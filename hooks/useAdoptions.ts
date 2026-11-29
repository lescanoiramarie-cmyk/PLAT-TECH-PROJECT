'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { isOpenApplication } from '@/lib/adoption';
import type { Tables } from '@/lib/supabase/types';

export interface StatusChange {
    id: string;
    status: string;
    note: string | null;
    created_at: string;
}

export interface MyAdoption extends Tables<'adoption_applications'> {
    /** Live status of the pet, or null when the listing was removed. */
    pet_status: string | null;
    history: StatusChange[];
}

/** All of the signed-in member's applications, newest change first. */
export function useMyAdoptions() {
    const { user } = useAuth();

    return useQuery({
        queryKey: ['my-adoptions', user?.id],
        enabled: !!user?.id,
        staleTime: 10_000,
        // Fallbacks for when realtime is unavailable
        refetchInterval: 30_000,
        refetchOnWindowFocus: true,
        refetchOnMount: 'always',
        queryFn: async (): Promise<MyAdoption[]> => {
            const { data: applications, error } = await supabase
                .from('adoption_applications')
                .select('*')
                .eq('user_id', user!.id)
                .order('status_changed_at', { ascending: false });
            if (error) throw error;
            if (!applications?.length) return [];

            const petIds = [...new Set(applications.map((item) => item.pet_listing_id).filter((id): id is string => !!id))];
            const [history, pets] = await Promise.all([
                supabase
                    .from('adoption_status_history')
                    .select('id, application_id, status, note, created_at')
                    .in('application_id', applications.map((item) => item.id))
                    .order('created_at', { ascending: true }),
                petIds.length
                    ? supabase.from('pet_listings').select('id, pet_name, image_url, status').in('id', petIds)
                    : Promise.resolve({ data: [], error: null }),
            ]);
            if (history.error) throw history.error;
            if (pets.error) throw pets.error;

            const petById = new Map((pets.data ?? []).map((pet) => [pet.id, pet]));
            return applications.map((item) => {
                const pet = item.pet_listing_id ? petById.get(item.pet_listing_id) : undefined;
                return {
                    ...item,
                    pet_name: pet?.pet_name ?? item.pet_name,
                    pet_image_url: pet?.image_url ?? item.pet_image_url,
                    pet_status: pet?.status ?? null,
                    history: (history.data ?? []).filter((change) => change.application_id === item.id),
                };
            });
        },
    });
}

/** The member's open application for one pet, if there is one. */
export function useMyOpenApplication(petId: string | undefined) {
    const { data } = useMyAdoptions();
    return data?.find((item) => item.pet_listing_id === petId && isOpenApplication(item.status)) ?? null;
}

/** Withdraw an open application. */
export function useCancelApplication() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (applicationId: string) => {
            const { error } = await supabase.rpc('cancel_my_application', { p_application_id: applicationId });
            if (error) throw error;
        },
        onSettled: () => {
            void queryClient.invalidateQueries({ queryKey: ['my-adoptions'] });
            void queryClient.invalidateQueries({ queryKey: ['pet'] });
            void queryClient.invalidateQueries({ queryKey: ['pets'] });
        },
    });
}
