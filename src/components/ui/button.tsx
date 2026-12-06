import React from "react";
import Icon from "../icon";

interface ButtonProps {
  children: React.ReactNode;
  variant?:
    | "primary"
    | "secondary"
    | "success"
    | "danger"
    | "warning"
    | "info"
    | "ghost"
    | "link"
    | "outline"
    | "text";
  size?: "2xs" | "xs" | "sm" | "md" | "lg" | "xl" | "2xl";
  shape?: "rounded" | "square" | "pill" | "circle";
  fullWidth?: boolean;
  disabled?: boolean;
  loading?: boolean;
  icon?: React.ReactElement | null;
  iconName?: string | null;
  iconPosition?: "left" | "right";
  type?: "button" | "submit" | "reset";
  iconSize?: number | null;
  iconColor?: string | null;
  className?: string;
  title?: string;
  onClick?: (e: React.MouseEvent<HTMLButtonElement, MouseEvent>) => void;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      children,
      variant = "primary",
      size = "md",
      shape = "rounded",
      fullWidth = false,
      disabled = false,
      loading = false,
      icon = null,
      iconName = null,
      iconPosition = "left",
      type = "button",
      iconSize = null,
      iconColor = null,
      className = "",
      onClick,
      ...rest
    }: ButtonProps,
    ref,
  ) => {
    // Base classes
    const baseClasses =
      "inline-flex items-center justify-center transition-all duration-200 font-medium focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:outline-none";

    // Size classes
    const sizeClasses = {
      "2xs": "text-xs py-0.5 px-1.5",
      xs: "text-xs py-1 px-2",
      sm: "text-sm py-1.5 px-3",
      md: "text-base py-2 px-4",
      lg: "text-lg py-2.5 px-5",
      xl: "text-xl py-3 px-6",
      "2xl": "text-2xl py-4 px-8",
    };

    // Shape classes
    const shapeClasses = {
      rounded: "rounded-lg",
      square: "rounded-none",
      pill: "rounded-full",
      circle: "rounded-full aspect-square",
    };

    // Variant classes. Filled variants use white text on AA-checked fills;
    // status fills stay muted so solid buttons are less fatiguing in light mode.
    const variantClasses = {
      primary: "bg-primary text-white shadow-sm hover:bg-primary-700",
      secondary:
        "bg-secondary-100 text-text-primary hover:bg-secondary-200 disabled:opacity-50",
      success:
        "bg-success text-white shadow-sm hover:opacity-90 disabled:opacity-50",
      danger:
        "bg-error text-white shadow-sm hover:opacity-90 disabled:opacity-50",
      warning:
        "bg-warning text-white shadow-sm hover:opacity-90 disabled:opacity-50",
      info: "bg-primary-700 text-white shadow-sm hover:opacity-90 disabled:opacity-50",
      ghost:
        "bg-transparent text-text-primary hover:bg-secondary-100 active:bg-secondary-200",
      link: "bg-transparent text-primary underline hover:text-primary-700 p-0",
      outline:
        "bg-transparent border border-border-medium text-primary hover:border-primary hover:bg-primary-50",
      text: "bg-transparent text-text-primary hover:bg-secondary-100 active:bg-secondary-200",
    };

    // Width classes
    const widthClasses = fullWidth ? "w-full" : "";

    // Disabled classes
    const disabledClasses = disabled ? "cursor-not-allowed opacity-60" : "";

    // Loading state
    const loadingContent = loading ? (
      <svg
        className="animate-spin -ml-1 mr-2 h-4 w-4"
        xmlns="http://www.w3.org/2000/svg"
        fill="none"
        viewBox="0 0 24 24"
      >
        <circle
          className="opacity-25"
          cx="12"
          cy="12"
          r="10"
          stroke="currentColor"
          strokeWidth="4"
        ></circle>
        <path
          className="opacity-75"
          fill="currentColor"
          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
        ></path>
      </svg>
    ) : null;

    // Icon rendering
    const renderIcon = () => {
      if (iconName) {
        // Use AppIcon component when iconName is provided
        const iconSizeMap = {
          "2xs": 12,
          xs: 14,
          sm: 16,
          md: 18,
          lg: 20,
          xl: 22,
          "2xl": 24,
        };

        const calculatedSize = iconSize || iconSizeMap[size] || 18;

        return (
          <Icon
            name={iconName}
            size={calculatedSize}
            color={iconColor || "currentColor"}
            className={`${children ? (iconPosition === "left" ? "mr-2" : "ml-2") : ""}`}
          />
        );
      }

      if (!icon) return null;

      return React.cloneElement(icon as React.ReactElement<{ className?: string }>, {
        className: `${children ? (iconPosition === "left" ? "mr-2" : "ml-2") : ""} h-5 w-5`,
      });
    };

    // Combine all classes
    const classes = `
    ${baseClasses}
    ${sizeClasses[size] || sizeClasses.md}
    ${shapeClasses[shape] || shapeClasses.rounded}
    ${variantClasses[variant] || variantClasses.primary}
    ${widthClasses}
    ${disabledClasses}
    ${className}
  `;

    return (
      <button
        ref={ref}
        type={type}
        className={classes}
        disabled={disabled || loading}
        onClick={onClick}
        {...rest}
      >
        {loading && loadingContent}
        {(icon || iconName) && iconPosition === "left" && renderIcon()}
        {children}
        {(icon || iconName) && iconPosition === "right" && renderIcon()}
      </button>
    );
  },
);

Button.displayName = "Button";

export default Button;
