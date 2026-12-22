import { createContext, useCallback, useContext, useMemo, useState } from "react";
import type { ReactNode } from "react";
import type { Occupation } from "../../../api/src/types.ts";
import { CITIES, MEMBERS } from "../data.ts";
import type { Member } from "../data.ts";

type AnalysisState = {
    members: Member[];
    selectedCityIds: string[];
    addMember: () => void;
    removeMember: (id: Member["id"]) => void;
    setMemberOccupation: (id: Member["id"], occupation: Occupation) => void;
    setMemberName: (id: Member["id"], name: string) => void;
    toggleCity: (id: string) => void;
    toggleAllCities: () => void;
};

const AnalysisContext = createContext<AnalysisState | null>(null);
const allCityIds = CITIES.map((city) => city.id);

// Direct analysis links keep the two-member demo; setup starts with Maya only.
function initialMembers(): Member[] {
    const defaults = window.location.hash.startsWith("#/analysis/")
        ? [MEMBERS.maya, MEMBERS.alex]
        : [MEMBERS.maya];
    return defaults.map((member) => ({ ...member, occupation: { ...member.occupation } }));
}

// Mounted above App: navigation preserves selections, while a full refresh resets them.
export function AnalysisProvider({ children }: { children: ReactNode }) {
    const [members, setMembers] = useState<Member[]>(initialMembers);
    const [selectedCityIds, setSelectedCityIds] = useState<string[]>(() => [...allCityIds]);

    const addMember = useCallback(() => {
        setMembers((current) => current.some((member) => member.id === "alex")
            ? current
            : [...current, { ...MEMBERS.alex, occupation: { ...MEMBERS.alex.occupation } }]);
    }, []);

    const removeMember = useCallback((id: Member["id"]) => {
        if (id === "maya") {
            return;
        }
        setMembers((current) => current.filter((member) => member.id !== id));
    }, []);

    const setMemberOccupation = useCallback((id: Member["id"], occupation: Occupation) => {
        setMembers((current) => current.map((member) => member.id === id
            ? { ...member, occupation: { ...occupation } }
            : member));
    }, []);

    const setMemberName = useCallback((id: Member["id"], name: string) => {
        setMembers((current) => current.map((member) => member.id === id ? { ...member, name } : member));
    }, []);

    const toggleCity = useCallback((id: string) => {
        if (!allCityIds.includes(id)) {
            return;
        }
        setSelectedCityIds((current) => allCityIds.filter((cityId) => cityId === id
            ? !current.includes(cityId)
            : current.includes(cityId)));
    }, []);

    const toggleAllCities = useCallback(() => {
        setSelectedCityIds((current) => current.length === allCityIds.length ? [] : [...allCityIds]);
    }, []);

    const value = useMemo(() => ({
        members, selectedCityIds, addMember, removeMember,
        setMemberOccupation, setMemberName, toggleCity, toggleAllCities,
    }), [members, selectedCityIds, addMember, removeMember, setMemberOccupation, setMemberName, toggleCity, toggleAllCities]);

    return <AnalysisContext.Provider value={value}>{children}</AnalysisContext.Provider>;
}

export function useAnalysis(): AnalysisState {
    const context = useContext(AnalysisContext);
    if (context === null) {
        throw new Error("useAnalysis must be used inside AnalysisProvider");
    }
    return context;
}
