import React, { createContext, useContext, useState, useCallback } from "react";

type ToastContextType = {
  showToast: (message: string) => void;
};

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);

    setTimeout(() => {
      setToast(null);
    }, 4000);
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      
      {toast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[9999] bg-tavern-danger text-tavern-cream px-6 py-3 rounded-lg shadow-2xl border border-tavern-danger-light animate-pulse">
          {toast}
        </div>
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
	return useContext(ToastContext);
}