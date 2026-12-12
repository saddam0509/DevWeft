// Skip link (M14 task 1.3): first focusable element, jumps past the
// shared nav straight to the single <main id="main-content"> landmark.
export function SkipLink() {
  return (
    <a className="skip-link" href="#main-content">
      Skip to content
    </a>
  );
}
