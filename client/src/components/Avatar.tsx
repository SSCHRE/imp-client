const avatarColors = [
  '#ef4444', '#f97316', '#eab308', '#22c55e', '#14b8a6',
  '#0ea5e9', '#6366f1', '#a855f7', '#ec4899', '#78716c',
];

interface Props {
  name: string;
  color: number;
  small?: boolean;
}

export function Avatar({ name, color, small = false }: Props) {
  return (
    <span aria-hidden="true" className={small ? 'avatar small' : 'avatar'} style={{ background: avatarColors[color % avatarColors.length] }}>
      {name.charAt(0).toUpperCase()}
    </span>
  );
}
