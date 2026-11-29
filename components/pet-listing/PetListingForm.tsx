'use client';

import { Home } from 'lucide-react';
import InlineIcon from '@/components/ui/InlineIcon';
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/lib/supabase/client";
import { resizeAndConvertToWebP } from "@/lib/imageUtils";
import SuccessDialog from "./form-sections/SuccessDialog";
import CaregiverInfoSection from "./form-sections/CaregiverInfoSection";
import PetInfoSection from "./form-sections/PetInfoSection";
import PhotoUploadSection from "./form-sections/PhotoUploadSection";
import TermsSection from "./form-sections/TermsSection";
import FormActions from "./form-sections/FormSubmitButtons";
import { INITIAL_FORM_DATA, type PetListingFormData } from "./form-sections/types";
import type { Tables } from "@/lib/supabase/types";

interface PetListingFormProps {
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
    isPage?: boolean;
    /** Edit this listing instead of adding a new one */
    pet?: EditablePet;
    /** Called after the listing was saved */
    onSaved?: () => void;
}

export type EditablePet = Pick<Tables<'pet_listings'>,
    'id' | 'pet_name' | 'animal_type' | 'breed' | 'age' | 'location' | 'description' | 'medical_info' | 'image_url' | 'caregiver_name' | 'mobile' | 'status'>;

const toFormData = (pet?: EditablePet): PetListingFormData => pet ? {
    caregiverName: pet.caregiver_name,
    mobile: pet.mobile,
    petName: pet.pet_name,
    location: pet.location,
    animalType: pet.animal_type ?? "",
    breed: pet.breed,
    medicalInfo: pet.medical_info,
    description: pet.description ?? "",
    age: pet.age ?? "",
    // Accepted when the pet was listed
    agreeToTerms: true,
    agreeToPrivacyPolicy: true,
} : { ...INITIAL_FORM_DATA };

const EDIT_STATUSES = [
    ["available", "Available"],
    ["urgent", "Urgent"],
    ["adopted", "Adopted"],
    ["archived", "Archived (hidden)"],
];

const PetListingForm = ({ open = true, onOpenChange = () => { }, isPage = false, pet, onSaved }: PetListingFormProps) => {
    const queryClient = useQueryClient();
    const [formData, setFormData] = useState(() => toFormData(pet));
    const [status, setStatus] = useState(pet?.status ?? "available");
    // The photo that is already stored (when editing)
    const [currentImageUrl, setCurrentImageUrl] = useState(pet?.image_url ?? null);
    const [image, setImage] = useState<File | null>(null);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [showSuccessDialog, setShowSuccessDialog] = useState(false);

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleSelectChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        setFormData(prev => ({ ...prev, animalType: e.target.value }));
    };

    const handleCheckboxChange = (name: string, checked: boolean) => {
        setFormData(prev => ({ ...prev, [name]: checked }));
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            setImage(file);
            const url = URL.createObjectURL(file);
            setPreviewUrl(url);
        }
    };

    const handleRemoveImage = () => {
        setImage(null);
        setPreviewUrl(null);
        setCurrentImageUrl(null);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!formData.agreeToTerms) {
            toast.error("Please agree to the Terms and Conditions");
            return;
        }

        if (!formData.agreeToPrivacyPolicy) {
            toast.error("Please agree to the Privacy Policy");
            return;
        }

        if (!formData.location) {
            toast.error("Please enter a location");
            return;
        }

        if (!formData.age) {
            toast.error("Please enter the pet's age");
            return;
        }

        setIsSubmitting(true);

        try {
            // The photo is optional: without one, the pet is shown with a placeholder image.
            let imageUrl: string | null = currentImageUrl;
            if (image) {
                // Convert to WebP (max 1200px wide, 85% quality)
                let webpBlob: Blob;
                try {
                    webpBlob = await resizeAndConvertToWebP(image, 1200, 0.85);
                } catch (conversionError) {
                    console.error('WebP conversion failed:', conversionError);
                    toast.error("Failed to process image. Please try a different photo.");
                    setIsSubmitting(false);
                    return;
                }

                const safeName = formData.petName
                    .toLowerCase()
                    .replace(/[^a-z0-9]/g, '-')
                    .replace(/-+/g, '-')
                    .replace(/^-|-$/g, '')
                    .substring(0, 30) || 'pet';
                const fileName = `${safeName}-${crypto.randomUUID().substring(0, 8)}.webp`;

                const { error: uploadError } = await supabase.storage
                    .from('pet-images')
                    .upload(fileName, webpBlob, {
                        contentType: 'image/webp',
                    });

                if (uploadError) {
                    console.error('Image upload failed:', uploadError);
                    toast.error("Photo upload failed. Remove the photo to submit without it, or try again.");
                    return;
                }

                // Verify the file actually exists in storage before using the URL
                const { data: urlData } = supabase.storage.from('pet-images').getPublicUrl(fileName);
                const verifyResponse = await fetch(urlData.publicUrl, { method: 'HEAD' });
                if (!verifyResponse.ok) {
                    console.error('Image upload verification failed:', verifyResponse.status);
                    toast.error("Image upload could not be verified. Please try again.");
                    setIsSubmitting(false);
                    return;
                }
                imageUrl = urlData.publicUrl;
            }

            const response = await fetch(pet ? `/api/pets/${pet.id}` : '/api/pets', {
                method: pet ? 'PATCH' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    name: formData.petName,
                    species: formData.animalType,
                    breed: formData.breed,
                    age: formData.age,
                    location: formData.location,
                    description: formData.description,
                    medical_info: formData.medicalInfo,
                    // An empty text removes the stored photo
                    image_url: imageUrl ?? (pet ? "" : null),
                    caregiver_name: formData.caregiverName,
                    mobile: formData.mobile,
                    ...(pet && status !== pet.status ? { status } : {}),
                }),
            });

            if (!response.ok) {
                const body: { error?: string; details?: { message: string }[] } | null =
                    await response.json().catch(() => null);
                toast.error(
                    body?.details?.map((detail) => detail.message).join(', ')
                    || body?.error
                    || "Failed to submit listing. Please try again."
                );
                return;
            }

            // Make the Browse page fetch the new pet.
            await queryClient.invalidateQueries({ queryKey: ['pets'] });
            await queryClient.invalidateQueries({ queryKey: ['pet'] });
            onSaved?.();

            if (pet) {
                toast.success(`"${formData.petName}" has been updated`);
                onOpenChange(false);
                return;
            }
            setShowSuccessDialog(true);
            resetForm();
            if (!isPage) {
                onOpenChange(false);
            }
        } catch (error) {
            console.error('Error submitting pet listing:', error);
            toast.error("Failed to submit listing. Please try again.");
        } finally {
            setIsSubmitting(false);
        }
    };

    const resetForm = () => {
        setFormData({ ...INITIAL_FORM_DATA });
        setImage(null);
        setPreviewUrl(null);
    };

    const formContent = (
        <form onSubmit={handleSubmit} className="space-y-8">
            <CaregiverInfoSection
                formData={formData}
                onInputChange={handleInputChange}
            />

            <PetInfoSection
                formData={formData}
                onInputChange={handleInputChange}
                onSelectChange={handleSelectChange}
            />

            <PhotoUploadSection
                previewUrl={previewUrl ?? currentImageUrl}
                onFileChange={handleFileChange}
                onRemoveImage={handleRemoveImage}
            />

            {pet ? (
                <div className="space-y-2">
                    <label htmlFor="petStatus" className="text-sm font-bold text-gray-700 ml-1">Adoption Status</label>
                    <select
                        id="petStatus"
                        value={status}
                        onChange={(e) => setStatus(e.target.value)}
                        className="w-full bg-gray-50 border-2 border-gray-200 rounded-2xl p-4 font-medium text-gray-800 focus:outline-none focus:border-playful-teal focus:ring-4 focus:ring-playful-teal/10"
                    >
                        {!EDIT_STATUSES.some(([value]) => value === pet.status) && <option value={pet.status} className="capitalize">{pet.status}</option>}
                        {EDIT_STATUSES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </select>
                </div>
            ) : (
                <TermsSection
                    formData={formData}
                    onCheckboxChange={handleCheckboxChange}
                />
            )}

            <FormActions
                isSubmitting={isSubmitting}
                isPage={isPage}
                onCancel={!isPage ? () => onOpenChange(false) : undefined}
                submitLabel={pet ? "Save Changes" : undefined}
            />
        </form>
    );

    return (
        <>
            {isPage ? (
                formContent
            ) : (
                <Dialog open={open} onOpenChange={onOpenChange}>
                    <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto rounded-[2rem] border-4 border-playful-yellow/20">
                        <DialogHeader>
                            <DialogTitle className="text-3xl font-heading font-black text-center text-playful-text">{pet ? `Edit ${pet.pet_name}` : 'List a Pet'}</DialogTitle>
                            <p className="text-center text-gray-600 font-medium">
                                {pet ? 'Update the details of this listing' : <>Help a pet find their forever home<InlineIcon icon={Home} /></>}
                            </p>
                        </DialogHeader>
                        {formContent}
                    </DialogContent>
                </Dialog>
            )}

            <SuccessDialog open={showSuccessDialog} onOpenChange={setShowSuccessDialog} />
        </>
    );
};

export default PetListingForm;
