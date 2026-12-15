import React from 'react';

interface ConvexErrorBoundaryProps {
  fallback:
    | React.ReactNode
    | ((error: Error, reset: () => void) => React.ReactNode);
  children: React.ReactNode;
}

interface ConvexErrorBoundaryState {
  error: Error | null;
}

export function formatConvexQueryError(error: Error, queryName?: string): {
  isMissingFunction: boolean;
  missingFunctionName: string | null;
  message: string;
} {
  const raw = error?.message || 'Error desconocido al consultar Convex.';
  const missingMatch =
    /Could not find public function for ['"]([^'"]+)['"]/i.exec(raw) ||
    /Function\s+['"]?([^\s'"]+)['"]?\s+not found/i.exec(raw);

  if (missingMatch) {
    return {
      isMissingFunction: true,
      missingFunctionName: missingMatch[1],
      message: `La consulta "${missingMatch[1]}" no existe en el despliegue de Convex en producción.`,
    };
  }

  return {
    isMissingFunction: false,
    missingFunctionName: null,
    message: queryName
      ? `Error al consultar ${queryName} en Convex: ${raw}`
      : raw,
  };
}

export class ConvexErrorBoundary extends React.Component<
  ConvexErrorBoundaryProps,
  ConvexErrorBoundaryState
> {
  constructor(props: ConvexErrorBoundaryProps) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error: Error): ConvexErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error): void {
    console.error('[Convex] Error en consulta reactiva:', error);
  }

  handleReset = (): void => {
    this.setState({ error: null });
  };

  render(): React.ReactNode {
    if (this.state.error) {
      if (typeof this.props.fallback === 'function') {
        return this.props.fallback(this.state.error, this.handleReset);
      }
      return this.props.fallback;
    }
    return this.props.children;
  }
}
