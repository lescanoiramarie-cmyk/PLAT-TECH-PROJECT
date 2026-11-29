'use client';

import Link from "next/link";
import { PawPrint, Upload, FileText, Shield, Home } from "lucide-react";
import InlineIcon from '@/components/ui/InlineIcon';
import { useAuth } from "@/contexts/AuthContext";
import PawprintLoader from "@/components/ui/PawprintLoader";
import PrimaryButton from "@/components/ui/PrimaryButton";
import PetListingForm from "@/components/pet-listing/PetListingForm";
import ScrollReveal from "@/components/ui/ScrollReveal";

const ListPet = () => {
  const { isAuthenticated, isAdmin, isLoading } = useAuth();

  if (isLoading) return <PawprintLoader fullScreen size="lg" message="Loading..." />;

  // Only admins post pets. The API and the database refuse everyone else too.
  if (!isAdmin) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center bg-playful-cream px-4 py-12">
        <section className="w-full max-w-md rounded-[2rem] bg-white p-10 text-center shadow-soft">
          <Shield aria-hidden="true" className="mx-auto mb-4 h-10 w-10 text-playful-coral-text" />
          <h1 className="mb-2 font-heading text-2xl font-black text-playful-text">Only admins can post a pet</h1>
          <p className="mb-6 text-sm text-gray-600">
            {isAuthenticated
              ? 'Do you know a pet that needs a home? Send the details to the admins and they will list it.'
              : 'Sign in with an admin account to list a pet for adoption.'}
          </p>
          <div className="flex flex-col gap-3">
            {isAuthenticated
              ? <Link href="/messages?support=1"><PrimaryButton className="w-full justify-center">Message the admins</PrimaryButton></Link>
              : <Link href="/login?redirect=/list-pet"><PrimaryButton className="w-full justify-center">Sign In</PrimaryButton></Link>}
            <Link href="/browse" className="inline-flex min-h-11 items-center justify-center text-sm font-bold text-playful-teal-text">Browse pets</Link>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="pt-4 lg:pt-8 pb-16 bg-playful-cream min-h-screen">
      <div className="max-w-7xl mx-auto px-4 lg:px-6">
        <div className="max-w-4xl mx-auto">
          {/* Header Section */}
          <ScrollReveal
            mode="fade-up"
            duration={0.5}
            width="100%"
            className="text-center mb-16 relative"
          >
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-64 h-64 bg-playful-yellow/20 rounded-full blur-3xl -z-10"></div>
            <div className="flex items-center justify-center gap-4 mb-6">
              <div className="bg-playful-yellow p-4 rounded-full text-white shadow-lg transform -rotate-6">
                <PawPrint className="h-8 w-8" />
              </div>
              <h1 className="text-3xl md:text-6xl font-heading font-black text-playful-text leading-tight">
                List a Pet for
                <span className="relative inline-block ml-3 transform -rotate-2">
                  <span className="absolute inset-0 bg-playful-coral rounded-2xl transform rotate-2"></span>
                  <span className="relative text-white px-4 py-1">Adoption</span>
                </span>
              </h1>
            </div>
            <p className="text-2xl md:text-3xl text-gray-600 font-bold max-w-2xl mx-auto font-heading">
              Help a pet find their forever home by listing them on our platform<InlineIcon icon={Home} />
            </p>
          </ScrollReveal>

          {/* Info Cards */}
          <ScrollReveal
            mode="fade-up"
            delay={0.2}
            width="100%"
            className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-16"
          >
            <div className="bg-white rounded-[2rem] p-6 shadow-soft border-2 border-playful-yellow/30 text-center hover:scale-105 transition-transform duration-300">
              <div className="bg-playful-yellow/20 p-4 w-16 h-16 mx-auto mb-4 flex items-center justify-center rounded-full text-yellow-600">
                <Upload className="h-8 w-8" />
              </div>
              <h3 className="text-xl font-heading font-bold text-playful-text mb-2">Upload Photos</h3>
              <p className="text-gray-600 font-medium text-sm">
                Share clear, high-quality photos of your pet to help them stand out
              </p>
            </div>

            <div className="bg-white rounded-[2rem] p-6 shadow-soft border-2 border-playful-coral/30 text-center hover:scale-105 transition-transform duration-300">
              <div className="bg-playful-coral/20 p-4 w-16 h-16 mx-auto mb-4 flex items-center justify-center rounded-full text-playful-coral">
                <FileText className="h-8 w-8" />
              </div>
              <h3 className="text-xl font-heading font-bold text-playful-text mb-2">Detailed Info</h3>
              <p className="text-gray-600 font-medium text-sm">
                Provide complete information about your pet's personality and needs
              </p>
            </div>

            <div className="bg-white rounded-[2rem] p-6 shadow-soft border-2 border-playful-teal/30 text-center hover:scale-105 transition-transform duration-300">
              <div className="bg-playful-teal/20 p-4 w-16 h-16 mx-auto mb-4 flex items-center justify-center rounded-full text-playful-teal">
                <Shield className="h-8 w-8" />
              </div>
              <h3 className="text-xl font-heading font-bold text-playful-text mb-2">Safe Process</h3>
              <p className="text-gray-600 font-medium text-sm">
                Listing details are validated before they are saved and published
              </p>
            </div>
          </ScrollReveal>

          {/* Form Section */}
          <ScrollReveal
            mode="fade-up"
            delay={0.4}
            width="100%"
            className="bg-white rounded-[2.5rem] p-6 md:p-12 shadow-xl border-2 border-gray-100"
          >
            <PetListingForm isPage={true} />
          </ScrollReveal>
        </div>
      </div>
    </div>
  );
};

export default ListPet;



