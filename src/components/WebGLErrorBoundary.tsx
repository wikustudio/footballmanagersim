import React from 'react';

interface WebGLErrorBoundaryProps {
  children: React.ReactNode;
  fallback?: React.ReactNode;
  label?: string;
  onError?: (error: Error) => void;
}

interface WebGLErrorBoundaryState {
  hasError: boolean;
}

/**
 * Local error boundary wrapping 3D WebGL views (StadiumWebGL3D & ClubCampusWebGL3D).
 * If a GPU driver, Safari/WebKit context quirk, or Three.js lifecycle error ever throws,
 * this boundary catches it locally and triggers a silent fallback to the 2D SVG view
 * instead of crashing the entire game into the root ErrorBoundary.
 */
export class WebGLErrorBoundary extends React.Component<
  WebGLErrorBoundaryProps,
  WebGLErrorBoundaryState
> {
  props: WebGLErrorBoundaryProps;
  state: WebGLErrorBoundaryState = { hasError: false };

  constructor(props: WebGLErrorBoundaryProps) {
    super(props);
    this.props = props;
  }

  static getDerivedStateFromError(): WebGLErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error): void {
    console.warn(`[${this.props.label || 'WebGLErrorBoundary'}] Falling back to 2D view after 3D error:`, error);
    try {
      this.props.onError?.(error);
    } catch {
      // Ignore callback error during fallback transition
    }
  }

  render(): React.ReactNode {
    if (this.state.hasError) {
      return this.props.fallback ?? null;
    }
    return this.props.children;
  }
}
