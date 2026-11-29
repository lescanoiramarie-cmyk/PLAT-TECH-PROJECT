'use client';

import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { AlertCircle, ArrowLeft, Home, PartyPopper, PawPrint } from 'lucide-react';
import { AnimatePresence } from 'framer-motion';
import { useEffect, useState } from 'react';
import { parseSlugId } from '@/utils/slugUtils';
import { usePetBySlug } from '@/hooks/usePets';

// Import Playful components
import PetDetailsHeader from '@/components/pet-details/PetDetailsHeader';
import PetInfoSection from '@/components/pet-details/PetInfoSection';
import AdoptionModal from '@/components/pet-details/AdoptionModal';
import ContactInfoCard from '@/components/pet-details/ContactInfoCard';
import PrimaryButton from '@/components/ui/PrimaryButton';
import ScrollReveal from '@/components/ui/ScrollReveal';
import PawprintLoader from '@/components/ui/PawprintLoader';
import AuthPromptModal from '@/components/ui/AuthPromptModal';
import { useAuth } from '@/contexts/AuthContext';
import { useMyOpenApplication } from '@/hooks/useAdoptions';
import { isAdoptable, PET_STATUS_LABELS } from '@/lib/adoption';

interface PetDetailsProps {
  initialPet?: import('@/types/pet.types').Pet | null;
}

const PetDetails = ({ initialPet }: PetDetailsProps) => {
  const params = useParams();
  const slug = params?.slug as string;
  const [isAdoptModalOpen, setIsAdoptModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [showAuthPrompt, setShowAuthPrompt] = useState(false);
  const router = useRouter();
  const { user, isAuthenticated } = useAuth();

  // Extract the short ID from the slug for database lookup
  const petIdPrefix = slug ? parseSlugId(slug) : '';

  const { data: pet, isLoading, error, refetch, isFetching } = usePetBySlug(petIdPrefix || undefined, initialPet);
  const myApplication = useMyOpenApplication(pet?.id);

  // Applying needs an account, so that the adopter can follow the progress.
  const openAdoptModal = () => {
    if (myApplication) {
      router.push('/my-adoptions');
      return;
    }
    if (!isAuthenticated) {
      setShowAuthPrompt(true);
      return;
    }
    setIsAdoptModalOpen(true);
    document.body.style.overflow = 'hidden';
  };

  // Leaving the page with the form open must not keep the next page from scrolling
  useEffect(() => () => { document.body.style.overflow = ''; }, []);

  const closeAdoptModal = () => {
    setIsAdoptModalOpen(false);
    document.body.style.overflow = '';
  };

  if (isLoading) {
    return <PawprintLoader fullScreen size="lg" message="Loading pet details..." />;
  }

  if (!pet) {
    return (
      <div className="pt-4 lg:pt-8 pb-16 max-w-7xl mx-auto px-4 lg:px-6 min-h-screen bg-playful-cream">
        <div className="text-center py-16 bg-white rounded-[2rem] shadow-soft max-w-2xl mx-auto">
          <AlertCircle className="h-16 w-16 text-gray-400 mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-gray-800 mb-4">
            {error ? 'Unable to Load Pet' : 'Pet Not Found'}
          </h1>
          <p className="text-gray-600 mb-8">
            {error ? 'We could not load this pet right now. Please try again.' : "Sorry, we couldn't find the pet you're looking for."}
          </p>
          {error && (
            <PrimaryButton onClick={() => void refetch()} disabled={isFetching} className="mb-4">
              Try Again
            </PrimaryButton>
          )}
          <Link href="/browse" className="flex items-center justify-center gap-2 font-bold text-playful-coral">
            <ArrowLeft className="h-4 w-4" />
            Back to Browse
          </Link>
        </div>
      </div>
    );
  }

  const petName = pet.name || pet.pet_name;
  const isOwnPet = !!user && pet.user_id === user.id;
  const canAdopt = isAdoptable(pet.status) && !isOwnPet;
  const adoptLabel = myApplication ? 'View my application'
    : isOwnPet ? 'This is your listing'
      : canAdopt ? <span className="inline-flex items-center gap-2">Adopt {petName} <PawPrint aria-hidden="true" className="h-5 w-5 shrink-0" /></span>
        : pet.status === 'adopted' ? <span className="inline-flex items-center gap-2">{petName} has been adopted <Home aria-hidden="true" className="h-5 w-5 shrink-0" /></span>
          : `Not available (${PET_STATUS_LABELS[pet.status]?.label ?? pet.status})`;
  const adoptDisabled = !myApplication && !canAdopt;

  return (
    <div className="pt-0 lg:pt-8 pb-32 lg:pb-16 bg-white lg:bg-playful-cream min-h-screen relative">
      {/* Absolute Back Button for Mobile (Floating over image) / Standard for Desktop */}
      <div className="absolute lg:relative top-safe lg:top-0 left-4 lg:left-0 z-50 lg:z-10 lg:container lg:mx-auto lg:px-4 mt-4 lg:mt-0 lg:mb-6">
        <Link
          href="/browse"
          className="inline-flex items-center justify-center lg:justify-start w-10 h-10 lg:w-auto lg:h-auto bg-black/30 lg:bg-transparent backdrop-blur-md lg:backdrop-blur-none rounded-full lg:rounded-none text-white lg:text-gray-600 hover:text-white lg:hover:text-playful-coral font-bold transition-colors shadow-sm lg:shadow-none active-scale lg:active:scale-100"
        >
          <ArrowLeft className="h-6 w-6 lg:mr-2 lg:h-5 lg:w-5" />
          <span className="hidden lg:inline">Back to Browse</span>
        </Link>
      </div>

      <div className="container mx-auto px-0 lg:px-4">
        <div className="flex flex-col lg:flex-row gap-0 lg:gap-8">
          {/* Left column with pet info */}
          <div className="flex-grow">
            <ScrollReveal mode="fade-up" width="100%">
              <PetDetailsHeader pet={pet} openAdoptModal={openAdoptModal} adoptLabel={adoptLabel} adoptDisabled={adoptDisabled} />
            </ScrollReveal>
            <div className="px-6 lg:px-0">
              <ScrollReveal mode="fade-up" delay={0.2} width="100%">
                <PetInfoSection pet={pet} />
              </ScrollReveal>
            </div>
          </div>

          {/* Right column with contact info */}
          <div className="px-6 lg:px-0 mt-8 lg:mt-0">
            <ScrollReveal
              mode="slide-left"
              delay={0.4}
              width="100%"
              className="w-full lg:w-auto"
            >
              <ContactInfoCard petId={pet.id} petLocation={pet.location} />
            </ScrollReveal>
          </div>
        </div>
      </div>

      {/* Mobile Sticky Floating Action Bar */}
      <div className="lg:hidden fixed bottom-6 left-4 right-4 p-4 bg-white/90 backdrop-blur-xl border border-gray-100 shadow-[0_8px_30px_rgba(0,0,0,0.12)] z-40 rounded-[2rem]">
        <PrimaryButton
          onClick={openAdoptModal}
          disabled={adoptDisabled}
          size="lg"
          className="w-full text-[17px] justify-center active-scale shadow-lg rounded-2xl py-3"
        >
          {adoptLabel}
        </PrimaryButton>
      </div>

      {/* Adoption Modal */}
      <AnimatePresence>
        {isAdoptModalOpen && (
          <AdoptionModal
            pet={pet}
            onClose={closeAdoptModal}
            isSubmitting={isSubmitting}
            setIsSubmitting={setIsSubmitting}
            setShowSuccess={setShowSuccess}
          />
        )}
      </AnimatePresence>

      <AuthPromptModal
        isOpen={showAuthPrompt}
        onClose={() => setShowAuthPrompt(false)}
        message={`Sign in to apply to adopt ${petName} and follow the progress of your application.`}
      />

      {/* Success Modal */}
      {showSuccess && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-[2rem] p-8 max-w-md w-full text-center shadow-2xl">
            <PartyPopper aria-hidden="true" className="mx-auto mb-4 h-16 w-16 text-playful-coral" strokeWidth={1.5} />
            <h2 className="text-3xl font-heading font-bold text-playful-text mb-2">
              Application Sent!
            </h2>
            <p className="text-gray-600 mb-6">
              Thank you for your interest in adopting {petName}. You can follow the progress in My Adoptions.
            </p>
            <PrimaryButton
              variant="outline"
              onClick={() => {
                closeAdoptModal();
                router.push('/my-adoptions');
              }}
              className="mb-3 w-full justify-center py-3.5 rounded-xl"
            >
              View my application
            </PrimaryButton>
            <PrimaryButton
              onClick={() => {
                setShowSuccess(false);
                closeAdoptModal();
              }}
              className="w-full justify-center active-scale py-3.5 rounded-xl"
            >
              Yay!
            </PrimaryButton>
          </div>
        </div>
      )}
    </div>
  );
};

export default PetDetails;
