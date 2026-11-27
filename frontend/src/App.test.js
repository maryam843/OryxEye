import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import App from "./App";
import DiscoverPage from "./pages/DiscoverPage";

// Answer fetch calls by URL; unknown URLs fail loudly.
function mockFetch(routes) {
  global.fetch = jest.fn(async (url) => {
    const key = Object.keys(routes).find(k => String(url).includes(k));
    if (!key) throw new Error(`Unexpected fetch: ${url}`);
    return { status: 200, ok: true, json: async () => routes[key] };
  });
}

afterEach(() => {
  localStorage.clear();
  delete global.fetch;
});

test("progress loads right after login, with the token, without a tab change", async () => {
  mockFetch({
    "/login": { user: { username: "kid1", email: "k@example.com" }, token: "tok123" },
    "/progress/kid1": { discoveries: [], totalDiscoveries: 2, totalQuizzes: 2, accuracy: 60, streak: 1, categories: [], weakest: null }
  });
  render(<App />);
  fireEvent.click(screen.getByText("Sign In"));
  fireEvent.change(screen.getByPlaceholderText("Enter your username"), { target: { value: "kid1" } });
  fireEvent.change(screen.getByPlaceholderText("Enter your password"), { target: { value: "Secret123!" } });
  fireEvent.click(screen.getByText(/Sign In 🚀/));

  await waitFor(() => {
    const call = global.fetch.mock.calls.find(([url]) => String(url).includes("/progress/kid1"));
    expect(call).toBeDefined();
    expect(call[1].headers.Authorization).toBe("Bearer tok123");
  });
  expect(JSON.parse(localStorage.getItem("oryxeye_user")).token).toBe("tok123");
});

test("an 'unknown' photo shows the model's message, not 'Analysis failed'", async () => {
  global.URL.createObjectURL = jest.fn(() => "blob:preview");
  mockFetch({ "/classify": { type: "unknown", message: "Hmm, I'm not sure what this is!" } });
  const showToast = jest.fn();
  const { container } = render(<DiscoverPage loggedInUser={{ username: "kid1" }} saveResult={jest.fn()} showToast={showToast} />);

  const file = new File(["x"], "photo.jpg", { type: "image/jpeg" });
  fireEvent.change(container.querySelector('input[type="file"]'), { target: { files: [file] } });
  fireEvent.click(container.querySelector(".btn-analyze"));

  await waitFor(() => expect(showToast).toHaveBeenCalledWith("Hmm, I'm not sure what this is!", "error"));
  expect(showToast).not.toHaveBeenCalledWith(expect.stringContaining("Analysis failed"), expect.anything());
  expect(global.fetch).toHaveBeenCalledTimes(1);
});
