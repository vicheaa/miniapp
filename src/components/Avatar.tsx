import { User } from 'lucide-react';

export function Avatar({ name }: { name: string }) {
  return <span className="avatar" aria-hidden>{name.trim().split(/\s+/).slice(0, 2)
    .map(word => Array.from(word)[0]).join('').toUpperCase() || <User size={20}/>}</span>;
}
