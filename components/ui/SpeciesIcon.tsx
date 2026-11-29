import { Bird, Cat, Dog, PawPrint, Rabbit, type LucideIcon } from 'lucide-react';

const ICONS: Record<string, LucideIcon> = { dog: Dog, cat: Cat, bird: Bird, rabbit: Rabbit, 'small pet': Rabbit };

/** The icon of a kind of pet ("Dog", "cat", "Small Pet"...); a paw for any other. */
export default function SpeciesIcon({ type, className }: { type?: string | null; className?: string }) {
    const Icon = ICONS[type?.toLowerCase() ?? ''] ?? PawPrint;
    return <Icon aria-hidden="true" className={className} />;
}
