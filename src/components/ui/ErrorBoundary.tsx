import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  onRecoverHome?: () => void;
  onResetStorage?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

/** Prevents silent black screens by catching unexpected runtime errors with a clear PT-BR recovery UI. */
export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Erro inesperado na interface.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('ErrorBoundary capturou erro:', error);
  }

  private handleBackHome = () => {
    this.setState({ hasError: false, errorMessage: '' });
    this.props.onRecoverHome?.();
  };

  private handleReset = () => {
    this.setState({ hasError: false, errorMessage: '' });
    this.props.onResetStorage?.();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="min-h-screen bg-[#0B0F14] text-[#F4F1EA] flex items-center justify-center p-4"
        >
          <div className="max-w-md w-full rounded-2xl bg-[#141B24] border border-[#F87171]/50 p-6 space-y-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-6 h-6 text-[#F87171] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <h1 className="text-lg font-bold text-[#F4F1EA]">
                  Ops! Algo saiu do esperado nesta tela.
                </h1>
                <p className="text-xs text-[#9BA6B2] leading-relaxed">
                  Detalhe técnico: <span className="font-mono text-[#FCA5A5]">{this.state.errorMessage}</span>
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 pt-2">
              <button
                type="button"
                onClick={this.handleBackHome}
                className="h-10 px-4 rounded-xl bg-[#FF8A00] text-[#0B0F14] text-xs font-bold cursor-pointer"
              >
                Voltar para Hoje
              </button>
              {this.props.onResetStorage && (
                <button
                  type="button"
                  onClick={this.handleReset}
                  className="h-10 px-4 rounded-xl bg-[#1B2431] border border-[#243040] text-xs font-semibold text-[#F4F1EA] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  Restaurar dados iniciais
                </button>
              )}
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
