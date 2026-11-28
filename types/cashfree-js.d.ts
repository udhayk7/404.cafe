// ============================================================================
// 404.cafe — Type Declarations for @cashfreepayments/cashfree-js
// Path: types/cashfree-js.d.ts
// ============================================================================

declare module "@cashfreepayments/cashfree-js" {
  export interface CashfreeCheckoutOptions {
    paymentSessionId: string;
    redirectTarget?: "_self" | "_blank" | "_top" | HTMLElement;
    values?: Record<string, any>;
  }

  export interface CashfreeCheckoutResult {
    error?: {
      message: string;
      code?: string;
    };
    redirect?: boolean;
    paymentDetails?: any;
  }

  export interface CashfreeInstance {
    checkout(options: CashfreeCheckoutOptions): Promise<CashfreeCheckoutResult>;
  }

  export interface CashfreeLoadOptions {
    mode: "sandbox" | "production";
  }

  export function load(options: CashfreeLoadOptions): Promise<CashfreeInstance>;
}
