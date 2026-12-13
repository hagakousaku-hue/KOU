import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || '予期しないエラーが発生しました。',
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('Application ErrorBoundary:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      let friendlyMessage = 'データの読み込みまたは保存中に問題が発生しました。';
      try {
        const parsed = JSON.parse(this.state.errorMessage);
        if (parsed?.error?.includes('permission') || parsed?.error?.includes('Missing')) {
          friendlyMessage =
            'データベースへのアクセス権限が不足しています。管理者アカウントでサインインしているかご確認ください。';
        }
      } catch {
        // Not a JSON FirestoreErrorInfo string
      }

      return (
        <div className="min-h-screen bg-[#F8F7F4] text-[#161614] dark:bg-[#111110] dark:text-[#F2F0EB] flex items-center justify-center px-6">
          <div className="max-w-lg w-full border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#181816] rounded-xl p-8">
            <p className="text-xs font-medium text-stone-500 dark:text-stone-400 mb-2">
              システム通知
            </p>
            <h1 className="text-2xl font-semibold mb-3">
              処理を完了できませんでした
            </h1>
            <p className="text-sm text-stone-600 dark:text-stone-300 leading-relaxed mb-6">
              {friendlyMessage}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 text-sm font-medium rounded-lg bg-[#1E40AF] text-white hover:bg-[#1E3A8A] transition-colors cursor-pointer"
            >
              ページを再読み込み
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
