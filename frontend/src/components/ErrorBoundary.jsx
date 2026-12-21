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
    console.error("Zaara dashboard error:", error, info);
  }

  handleReload = () => {
    window.location.reload();
  };

  handleRetry = () => {
    this.setState({ hasError: false, errorMessage: "" });
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const { inline = false, title = "Zaara Error" } = this.props;
    const wrapperClass = inline
      ? "cmd-card flex h-full w-full items-center justify-center border p-6"
      : "cmd-backdrop flex min-h-screen items-center justify-center p-6";
    const cardClass = inline
      ? "max-w-sm text-center"
      : "cmd-card max-w-md border p-6 text-center shadow-lg";

    return (
      <div className={wrapperClass}>
        <div role="alert" className={cardClass}>
          <h1 className="cmd-text-primary text-lg font-semibold uppercase tracking-[0.12em]">
            {title}
          </h1>
          <p className="cmd-text-secondary mt-2 text-sm">
            {this.state.errorMessage}
          </p>
          <button
            type="button"
            onClick={inline ? this.handleRetry : this.handleReload}
            className="mt-4 rounded-full px-5 py-2 text-xs font-semibold uppercase tracking-[0.12em] transition"
            style={{
              backgroundColor: "var(--btn-primary-bg)",
              color: "var(--btn-primary-text)",
            }}
          >
            {inline ? "Retry" : "Reload"}
          </button>
        </div>
      </div>
    );
  }
}
