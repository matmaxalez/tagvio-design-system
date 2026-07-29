export interface BadgeProps {
  children: React.ReactNode;
  tone?: "neutral" | "ai" | "success" | "warning" | "danger";
}

export interface TagProps {
  children: React.ReactNode;
  onRemove?: () => void;
}
