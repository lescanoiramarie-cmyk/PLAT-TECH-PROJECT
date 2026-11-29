'use client';

import React, { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { usePets } from '@/hooks/usePets';
import { useFilters } from '@/hooks/useFilters';
import PetFilters from '@/components/browse/PetFilters';
import PetGrid from '@/components/browse/PetGrid';
import { Search, Filter, PawPrint, Frown } from 'lucide-react';
import PrimaryButton from '@/components/ui/PrimaryButton';
import ScrollReveal from '@/components/ui/ScrollReveal';
import SmoothScroll from '@/components/ui/SmoothScroll';
import { BROWSE_PAGE_SIZE, getBrowsePageFromPath, getBrowsePageHref } from '@/lib/browse-pagination';
import { toAnimalType } from '@/utils/petUtils';

interface BrowsePetsProps {
  initialPets?: import('@/types/pet.types').Pet[];
  initialTotalPets?: number;
}

const BrowsePets = ({ initialPets, initialTotalPets }: BrowsePetsProps) => {
  // Search and type of the address, e.g. from the home page. Read after the first
  // render, because the server does not know them.
  const [{ search: initialSearch, type: initialType }, setUrlParams] = useState({ search: '', type: 'all' });
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setUrlParams({ search: params.get('search') || '', type: toAnimalType(params.get('type')) ?? 'all' });
  }, []);

  // Custom hooks for data management
  const { pets, isLoading, error, isPlaceholderData } = usePets(initialPets);
  const {
    filters,
    showFilters,
    updateFilter,
    resetFilters,
    toggleFilters,
    getFilteredAndSortedPets
  } = useFilters(initialSearch, initialType);

  // The address holds the page, so that Back, Forward and Reload work
  const currentPage = getBrowsePageFromPath(usePathname());
  const goToFirstPage = () => {
    if (currentPage > 1) window.history.replaceState(null, '', getBrowsePageHref(1));
  };

  // Handle side effects
  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.scrollTo(0, 0);
    }
  }, []);

  // Get filtered and sorted pets
  const filteredAndSortedPets = getFilteredAndSortedPets(pets);

  // Pagination logic
  const hasFetchedFullCollection = !isPlaceholderData;
  const totalPetCount = hasFetchedFullCollection
    ? filteredAndSortedPets.length
    : initialTotalPets ?? filteredAndSortedPets.length;
  const totalPages = Math.max(1, Math.ceil(totalPetCount / BROWSE_PAGE_SIZE));
  // Pets can leave the list while it is open (adopted), so the last page can disappear.
  const shownPage = Math.min(currentPage, totalPages);
  const indexOfLastPet = shownPage * BROWSE_PAGE_SIZE;
  const indexOfFirstPet = indexOfLastPet - BROWSE_PAGE_SIZE;
  const currentPets = hasFetchedFullCollection
    ? filteredAndSortedPets.slice(indexOfFirstPet, indexOfLastPet)
    : filteredAndSortedPets;

  // Handle search change
  const handleSearchChange = (value: string) => {
    updateFilter('searchTerm', value);
    goToFirstPage(); // Reset to first page when searching
  };

  // Filters start again from the first page
  const handleFilterChange: typeof updateFilter = (key, value) => {
    updateFilter(key, value);
    goToFirstPage();
  };

  // Once every pet is loaded, pages are switched here so that filters are kept
  const handlePageChange = (page: number) => {
    if (page !== currentPage) window.history.pushState(null, '', getBrowsePageHref(page));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Handle sort change
  const handleSortChange = (value: string) => {
    updateFilter('sortBy', value as 'newest' | 'oldest' | 'nameAsc' | 'nameDesc');
    goToFirstPage();
  };

  // Handle error state
  if (error) {
    return (
      <div className="pt-4 lg:pt-8 pb-16 bg-playful-cream min-h-screen">
        <div className="max-w-7xl mx-auto px-4 lg:px-6 text-center">
          <ScrollReveal
            mode="fade-up"
            width="100%"
            className="bg-white rounded-3xl p-12 shadow-soft border-2 border-red-100 max-w-2xl mx-auto"
          >
            <Frown aria-hidden="true" className="mx-auto mb-6 h-16 w-16 text-gray-400" strokeWidth={1.5} />
            <p className="text-2xl mb-6 font-heading font-bold text-gray-800">{error}</p>
            <PrimaryButton
              onClick={() => window.location.reload()}
              variant="primary"
              size="lg"
            >
              Try Again
            </PrimaryButton>
          </ScrollReveal>
        </div>
      </div>
    );
  }

  return (
    <>
      <SmoothScroll />
      <div className="min-h-screen bg-playful-cream pb-20">
      {/* Compact Header */}
      <div className="hidden pt-4 md:block lg:pt-6 pb-0 relative overflow-hidden">
        <div className="max-w-[1600px] mx-auto px-4 lg:px-8 xl:px-12 relative z-10">
          <ScrollReveal mode="fade-up" width="100%">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 mb-4">
              <div>
                <h1 className="text-2xl md:text-3xl font-heading font-black text-playful-text flex items-center gap-2">
                  <span className="bg-amber-300/80 px-4 py-1.5 rounded-2xl flex items-center gap-2">
                    <PawPrint className="w-6 h-6 text-amber-700 hidden md:block" />
                    Browse Pets
                  </span>
                </h1>
              </div>
            </div>
          </ScrollReveal>
        </div>
      </div>

      <div className="max-w-[1600px] mx-auto px-4 lg:px-8 xl:px-12 relative z-20">
        {/* Search Bar */}
        <div className="relative z-40 px-4 md:px-0 pt-2 md:pt-4 pb-2 bg-playful-cream/90 backdrop-blur-md">
          <ScrollReveal
            mode="fade-up"
            delay={0.2}
            width="100%"
            className="w-full"
          >
            <div className="bg-white rounded-[1.5rem] md:rounded-full p-1.5 md:p-2 shadow-sm border border-gray-200 focus-within:border-playful-coral focus-within:shadow-md transition-all duration-300 flex flex-row gap-2 items-center hover:border-playful-coral/50">
              <div className="flex-grow relative flex items-center">
                <Search className="absolute left-4 w-5 h-5 text-gray-400" />
                <input
                  type="text"
                  aria-label="Search pets"
                  placeholder="Search for dogs, cats, or specific breeds..."
                  className="w-full pl-11 pr-4 py-2.5 bg-transparent border-none font-medium text-gray-700 placeholder-gray-400 focus:outline-none focus:ring-0 text-sm md:text-base"
                  value={filters.searchTerm}
                  onChange={(e) => handleSearchChange(e.target.value)}
                />
              </div>
              <PrimaryButton
                onClick={toggleFilters}
                variant={showFilters ? "primary" : "outline"}
                className={`flex-shrink-0 flex items-center justify-center rounded-full h-[42px] w-[42px] md:h-auto md:w-auto md:px-6 md:py-2.5 transition-all duration-200 ${!showFilters ? 'border-gray-200 text-gray-600 hover:bg-gray-50' : ''} p-0`}
                title="Toggle Filters"
              >
                <Filter className="h-4 w-4" />
                <span className="hidden md:inline ml-2 text-sm font-bold">Filters {showFilters ? 'On' : ''}</span>
              </PrimaryButton>
            </div>
          </ScrollReveal>
        </div>

        {/* Filters */}
        <PetFilters
          filters={filters}
          onFilterChange={handleFilterChange}
          onResetFilters={() => { resetFilters(); goToFirstPage(); }}
          showFilters={showFilters}
          onClose={toggleFilters}
        />

        {/* Pets Grid */}
        <PetGrid
          pets={currentPets}
          isLoading={isLoading}
          currentPage={shownPage}
          totalPets={totalPetCount}
          onPageChange={hasFetchedFullCollection ? handlePageChange : undefined}
          totalPages={totalPages}
          sortBy={filters.sortBy}
          onSortChange={handleSortChange}
        />
      </div>
      </div>
    </>
  );
};

export default BrowsePets;



