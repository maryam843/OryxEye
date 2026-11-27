// Route tests for server.js. MongoDB runs in memory (mongodb-memory-server)
// and every Groq call is replaced by a mock, so no database or API key is needed.
process.env.JWT_SECRET = "test-secret";
delete process.env.GROQ_MODEL;

const request  = require("supertest");
const mongoose = require("mongoose");
const bcrypt   = require("bcrypt");
const { MongoMemoryServer } = require("mongodb-memory-server");
const { app, safeParseLLMJson } = require("../server");

let mongo;
const User       = () => mongoose.model("User");
const Discovery  = () => mongoose.model("Discovery");
const QuizResult = () => mongoose.model("QuizResult");

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
});

afterEach(async () => {
  jest.restoreAllMocks();
  await Promise.all(Object.values(mongoose.connection.collections).map(c => c.deleteMany({})));
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

async function signupAndLogin(username = "kid1", password = "Secret123!") {
  await request(app).post("/signup").send({ username, email: "kid@example.com", password }).expect(200);
  const res = await request(app).post("/login").send({ username, password }).expect(200);
  return res.body.token;
}

// Replace fetch (used for Groq) with a reply holding the given text.
function mockGroqReply(content, ok = true) {
  return jest.spyOn(global, "fetch").mockResolvedValue({
    ok,
    json: async () => (ok ? { choices: [{ message: { content } }] } : { error: { message: content } })
  });
}

describe("accounts and login", () => {
  test("signup stores a bcrypt hash, not the password", async () => {
    await request(app).post("/signup").send({ username: "kid1", email: "kid@example.com", password: "Secret123!" }).expect(200);
    const user = await User().findOne({ username: "kid1" });
    expect(user.password).not.toBe("Secret123!");
    expect(await bcrypt.compare("Secret123!", user.password)).toBe(true);
  });

  test("login returns a token for the right password and 401 for a wrong one", async () => {
    const token = await signupAndLogin();
    expect(typeof token).toBe("string");
    await request(app).post("/login").send({ username: "kid1", password: "wrong" }).expect(401);
  });

  test("a query operator in the login body does not log anyone in", async () => {
    await signupAndLogin();
    const a = await request(app).post("/login").send({ username: "kid1", password: { $ne: null } });
    const b = await request(app).post("/login").send({ username: { $ne: null }, password: { $ne: null } });
    expect(a.status).toBe(400);
    expect(b.status).toBe(400);
    expect(a.body.token).toBeUndefined();
    expect(b.body.token).toBeUndefined();
  });

  test("an old account with a plain-text password can log in and is upgraded to a hash", async () => {
    await User().create({ username: "old", email: "old@example.com", password: "Plain123!" });
    await request(app).post("/login").send({ username: "old", password: "Plain123!" }).expect(200);
    const user = await User().findOne({ username: "old" });
    expect(user.password.startsWith("$2")).toBe(true);
    await request(app).post("/login").send({ username: "old", password: "Plain123!" }).expect(200);
  });
});

describe("routes with user data need a token", () => {
  test("progress: 401 without a token, 403 for another user, 200 for yourself", async () => {
    const token = await signupAndLogin("kid1");
    await signupAndLogin("kid2");
    await request(app).get("/progress/kid1").expect(401);
    await request(app).get("/progress/kid2").set("Authorization", `Bearer ${token}`).expect(403);
    const res = await request(app).get("/progress/kid1").set("Authorization", `Bearer ${token}`).expect(200);
    expect(res.body.totalDiscoveries).toBe(0);
  });

  test("save-result: 401 without a token, saves for the token's user", async () => {
    const token = await signupAndLogin("kid1");
    await request(app).post("/save-result").send({ username: "kid1", speciesName: "Lion" }).expect(401);
    await request(app).post("/save-result").set("Authorization", `Bearer ${token}`)
      .send({ username: "someone-else", speciesName: "Lion", category: "animal", quizScore: 4, totalQuestions: 5 })
      .expect(200);
    expect(await Discovery().countDocuments({ username: "kid1" })).toBe(1);
    expect(await Discovery().countDocuments({ username: "someone-else" })).toBe(0);
    const res = await request(app).get("/progress/kid1").set("Authorization", `Bearer ${token}`).expect(200);
    expect(res.body.accuracy).toBe(80);
    expect(res.body.streak).toBe(1);
  });

  test("a forged token is rejected", async () => {
    await signupAndLogin("kid1");
    const jwt = require("jsonwebtoken");
    const forged = jwt.sign({ sub: "kid1" }, "not-the-secret");
    await request(app).get("/progress/kid1").set("Authorization", `Bearer ${forged}`).expect(401);
  });

  test("save-result for a user that no longer exists returns 404 and writes nothing", async () => {
    const token = await signupAndLogin("kid1");
    await User().deleteOne({ username: "kid1" });
    await request(app).post("/save-result").set("Authorization", `Bearer ${token}`)
      .send({ speciesName: "Lion", category: "animal", quizScore: 1, totalQuestions: 5 })
      .expect(404);
    expect(await Discovery().countDocuments()).toBe(0);
    expect(await QuizResult().countDocuments()).toBe(0);
  });
});

describe("LLM routes (Groq mocked)", () => {
  test("the default model is a current Groq model", async () => {
    const res = await request(app).get("/").expect(200);
    expect(res.body.model).toBe("openai/gpt-oss-120b");
  });

  test("quiz answers given as a letter are mapped to the option text; unusable questions are dropped", async () => {
    mockGroqReply(JSON.stringify({
      speciesName: "Lion", lesson: "l", funFact: "f",
      quiz: [
        { question: "What do lions eat?", options: ["A) Grass", "B) Meat", "C) Fruit", "D) Fish"], answer: "B" },
        { question: "Where?", options: ["Savanna", "Ocean", "Arctic", "Moon"], answer: "Savanna" },
        { question: "Sound?", options: ["A) Roar", "B) Moo", "C) Quack", "D) Hiss"], answer: "A) Roar" },
        { question: "Broken", options: ["Yes", "No"], answer: "Maybe" }
      ]
    }));
    const res = await request(app).post("/generate-quiz").send({ speciesName: "Lion", category: "animal" }).expect(200);
    expect(res.body.quiz).toHaveLength(3);
    for (const q of res.body.quiz) expect(q.options).toContain(q.answer);
    expect(res.body.quiz[0].answer).toBe("B) Meat");
  });

  test("guess route returns a clear 500 when Groq returns an error", async () => {
    mockGroqReply("model not found", false);
    const res = await request(app).get("/guess/new").expect(500);
    expect(res.body.error).toBe("model not found");
  });

  test("guess route asks Groq for enough tokens for a reasoning model", async () => {
    const spy = mockGroqReply('{"answer":"Lion","clues":["a","b","c"],"funFact":"f","emoji":"x"}');
    const res = await request(app).get("/guess/new").expect(200);
    expect(res.body.answer).toBe("Lion");
    expect(JSON.parse(spy.mock.calls[0][1].body).max_tokens).toBeGreaterThanOrEqual(1000);
  });
});

describe("guess checker and JSON parser (no LLM)", () => {
  test("plural and exact matches pass without calling Groq", async () => {
    const spy = jest.spyOn(global, "fetch");
    const res = await request(app).post("/check-guess").send({ guess: "lions", answer: "Lion" }).expect(200);
    expect(res.body.correct).toBe(true);
    expect(spy).not.toHaveBeenCalled();
  });

  test("safeParseLLMJson handles code fences and trailing commas", () => {
    expect(safeParseLLMJson('```json\n{"a": [1, 2,],}\n```')).toEqual({ a: [1, 2] });
  });
});
