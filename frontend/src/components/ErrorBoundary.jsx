import { Component } from "react";

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: "" };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || "Something went wrong in the dashboard.",
    };
  }

  componentDidCatch(error, info) {
    console.error("Jarvis dashboard error:", error, info);
  }

  handleReload = () => {
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="cmd-backdrop flex min-h-screen items-center justify-center p-6">
        <div
          role="alert"
          className="cmd-card max-w-md border p-6 text-center shadow-lg"
        >
          <h1 className="cmd-text-primary text-lg font-semibold uppercase tracking-[0.12em]">
            Jarvis Error
          </h1>
          <p className="cmd-text-secondary mt-2 text-sm">
            {this.state.errorMessage}
          </p>
          <button
            type="button"
            onClick={this.handleReload}
            className="mt-4 rounded-full px-5 py-2 text-xs font-semibold uppercase tracking-[0.12em] transition"
            style={{
              backgroundColor: "var(--btn-primary-bg)",
              color: "var(--btn-primary-text)",
            }}
          >
            Reload
          </button>
        </div>
      </div>
    );
  }
}
