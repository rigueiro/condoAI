import React, { forwardRef } from "react";

interface Props {
  className?: string;
  type?: string;
  [x: string]: any;
}

const Input = forwardRef<HTMLInputElement, Props>(
  ({ className = "", type = "text", ...props }, ref) => {
    const baseClass =
      "flex h-10 w-full rounded-lg border border-border-medium bg-surface px-3 py-2 text-base text-text-primary placeholder:text-text-secondary file:border-0 file:bg-transparent file:text-sm file:font-medium focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50 md:text-sm";

    return (
      <input
        type={type}
        className={baseClass + " " + className}
        ref={ref}
        {...props}
      />
    );
  },
);

Input.displayName = "Input";

export default Input;
