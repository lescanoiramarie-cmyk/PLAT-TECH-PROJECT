import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import SpeciesIcon from '@/components/ui/SpeciesIcon';
import { PET_STATUS_LABELS } from '@/lib/adoption';
import type { EditablePet } from '@/components/pet-listing/PetListingForm';

/** What members see about a pet, without leaving the admin panel. */
export default function PetPreview({ pet, onClose }: { pet: EditablePet; onClose: () => void }) {
    const status = PET_STATUS_LABELS[pet.status];
    const details = [
        ['Type', pet.animal_type], ['Breed', pet.breed], ['Age', pet.age], ['Location', pet.location],
        ['Medical information', pet.medical_info], ['Caregiver', pet.caregiver_name], ['Contact number', pet.mobile],
    ];
    return (
        <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
            <DialogContent className="max-h-[90vh] overflow-y-auto rounded-2xl sm:max-w-[560px]">
                <DialogHeader>
                    <DialogTitle className="flex flex-wrap items-center gap-2 font-heading text-2xl font-bold text-playful-text">
                        {pet.pet_name}
                        <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${status?.badge ?? 'bg-gray-200 text-gray-700'}`}>{status?.label ?? pet.status}</span>
                    </DialogTitle>
                </DialogHeader>
                {pet.image_url
                    ? <img src={pet.image_url} alt={pet.pet_name} className="max-h-72 w-full rounded-xl bg-gray-100 object-contain" />
                    : <div className="flex h-40 items-center justify-center rounded-xl bg-gray-100 text-gray-400"><SpeciesIcon type={pet.animal_type} className="h-14 w-14" /></div>}
                {pet.description && <p className="whitespace-pre-wrap break-words text-sm text-gray-600">{pet.description}</p>}
                <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                    {details.map(([label, value]) => (
                        <div key={label}>
                            <dt className="text-xs font-semibold text-gray-500">{label}</dt>
                            <dd className="break-words text-playful-text">{value || 'Not given'}</dd>
                        </div>
                    ))}
                </dl>
            </DialogContent>
        </Dialog>
    );
}
