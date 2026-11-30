import Image from "@/components/image";

type Size = "sm" | "md" | "lg";

const SIZE_CLASS: Record<Size, string> = {
  sm: "h-9 w-9 text-xs",
  md: "h-10 w-10 text-sm",
  lg: "h-14 w-14 text-base",
};

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0][0];
  const last = parts.length > 1 ? parts[parts.length - 1][0] : "";
  return `${first}${last}`.toUpperCase();
}

type Props = {
  name: string;
  src?: string | null;
  size?: Size;
};

/** Round avatar. Falls back to initials so an owner without a photo is never an empty circle. */
export default function Avatar({ name, src, size = "md" }: Props) {
  return (
    <div
      aria-hidden
      className={`flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary-100 font-semibold text-primary ${SIZE_CLASS[size]}`}
    >
      {src ? (
        <Image src={src} alt="" className="h-full w-full object-cover" />
      ) : (
        initials(name)
      )}
    </div>
  );
}
