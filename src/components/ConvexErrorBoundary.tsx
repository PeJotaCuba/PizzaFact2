import React from 'react';

interface ConvexErrorBoundaryProps {
  fallback: React.ReactNode;
  children: React.ReactNode;
}

interface ConvexErrorBoundaryState {
  hasError: boolean;
}

export class ConvexErrorBoundary extends React.Component<
  ConvexErrorBoundaryProps,
  ConvexErrorBoundaryState
> {
  constructor(props: ConvexErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ConvexErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error): void {
    console.warn('[Convex] Temporalmente no disponible; usando datos locales de respaldo.', error);
  }

  render(): React.ReactNode {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}
