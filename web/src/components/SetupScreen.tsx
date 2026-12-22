import type { ReactNode } from "react";
import type { Member } from "../data.ts";
import type { Occupation } from "../../../api/src/types.ts";
import { api, OFFLINE_MESSAGE } from "../api.ts";
import { useAnalysis } from "../state/AnalysisContext.tsx";
import { useEffect, useRef, useState } from "react";
import { CITIES } from "../data.ts";
import { ICONS } from "../assets.ts";
import { Avatar, Header, Notice, useNotice } from "./common.tsx";

function SectionTitle({ number, children }: { number: number; children: ReactNode }) {
    return (
        <h2 className="setup-section__title">
            <span className="number-badge number-badge--grey">{number}</span>
            {children}
        </h2>
    );
}

const NAME_MAX_LENGTH = 10; // Characters

// Click the name to edit it; Enter or leaving the field saves, Escape cancels, an empty name is ignored.
function MemberName({ member }: { member: Member }) {
    const { setMemberName } = useAnalysis();
    const [draft, setDraft] = useState<string | null>(null);
    const cancelled = useRef(false); // Escape removes the field, which can still fire a blur

    function startEditing() {
        cancelled.current = false;
        setDraft(member.name);
    }

    function save() {
        if (cancelled.current) {
            return;
        }

        const name = draft?.trim();
        if (name) {
            setMemberName(member.id, name);
        }

        setDraft(null);
    }

    if (draft === null) {
        return (
            <button className="member-card__name" type="button" onClick={startEditing} title="Edit name">
                {member.name}
            </button>
        );
    }

    return (
        <input
            className="member-card__name member-card__name-input"
            value={draft}
            maxLength={NAME_MAX_LENGTH}
            autoFocus
            aria-label={`Name for ${member.name}`}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={save}
            onKeyDown={(event) => {
                if (event.key === "Enter") {
                    save();
                } else if (event.key === "Escape") {
                    cancelled.current = true;
                    setDraft(null);
                }
            }}
        />
    );
}

function MemberCard({ member, occupations, loadingOccupations, onOccupationChange, onRemove }: { member: Member; occupations: Occupation[]; loadingOccupations: boolean; onOccupationChange: (code: string) => void; onRemove: () => void }) {
    return (
        <section className="member-card" aria-label={member.name}>
            <div className="member-card__identity">
                <Avatar memberId={member.id} size={46} />
                <div className="member-card__text">
                    <div className="member-card__name-row">
                        <h3 className="member-card__heading"><MemberName member={member} /></h3>
                        {member.isYou && <span className="member-card__you">You</span>}
                    </div>
                </div>
                {!member.isYou && (
                    <button
                        className="icon-button member-card__remove"
                        type="button"
                        onClick={onRemove}
                        aria-label={`Remove ${member.name}`}
                    >
                        <img src={ICONS.close} alt="" />
                    </button>
                )}
            </div>

            <label className="field-label" htmlFor={`occupation-${member.id}`}>
                Occupation
            </label>
            <div className="select">
                <select
                    id={`occupation-${member.id}`}
                    value={member.occupation.code}
                    disabled={loadingOccupations || occupations.length === 0}
                    onChange={(event) => onOccupationChange(event.target.value)}
                >
                    {!occupations.some((item) => item.code === member.occupation.code) && (
                        <option value={member.occupation.code}>{member.occupation.title}</option>
                    )}
                    {occupations.map((occupation) => (
                        <option value={occupation.code} key={occupation.code}>
                            {occupation.title}
                        </option>
                    ))}
                </select>
                <img className="select__chevron" src={ICONS.chevronDown} alt="" />
            </div>
        </section>
    );
}

function AddMemberCard({ onAdd }: { onAdd: () => void }) {
    return (
        <button className="add-member-card" type="button" onClick={onAdd}>
            <span className="add-member-card__icon">
                <img src={ICONS.plus} alt="" />
            </span>
            <strong className="add-member-card__text">
                Add Another Member
                <br />
                to this analysis
            </strong>
        </button>
    );
}

function CityOption({ city, checked, onToggle }: { city: (typeof CITIES)[number]; checked: boolean; onToggle: () => void }) {
    return (
        <label className="city-option">
            <input
                className="city-option__input"
                type="checkbox"
                checked={checked}
                onChange={onToggle}
            />
            <span className="city-option__box">
                <img src={ICONS.checkboxCheck} alt="" />
            </span>
            <span className="city-option__name">{city.name}</span>
        </label>
    );
}

export default function SetupScreen({ onHome, onStart }: { onHome: () => void; onStart: () => void }) {
    const { members, selectedCityIds, addMember, removeMember, setMemberOccupation, toggleCity, toggleAllCities } = useAnalysis();
    const [occupations, setOccupations] = useState<Occupation[]>([]);
    const [loadError, setLoadError] = useState("");
    const [loadingOccupations, setLoadingOccupations] = useState(true);
    const [usingSnapshot, setUsingSnapshot] = useState(false);
    const [error, setError] = useState(""); // City-selection validation stays local.
    const [notice, showNotice] = useNotice();

    useEffect(() => {
        const controller = new AbortController();
        api.occupations(controller.signal)
            .then((loaded) => {
                if (!controller.signal.aborted) {
                    setOccupations(loaded.data);
                    setUsingSnapshot(loaded.source === "snapshot");
                    setLoadError("");
                }
            })
            .catch((error: unknown) => {
                if (!controller.signal.aborted) {
                    setLoadError(error instanceof Error ? error.message : "Unable to load occupations");
                }
            })
            .finally(() => {
                if (!controller.signal.aborted) {
                    setLoadingOccupations(false);
                }
            });
        return () => controller.abort();
    }, []);

    function changeOccupation(memberId: Member["id"], code: string) {
        const occupation = occupations.find((item) => item.code === code);
        if (occupation) {
            setMemberOccupation(memberId, occupation);
        }
    }

    const allSelected = selectedCityIds.length === CITIES.length;
    const isFull = members.length === 2;

    function addMemberOrNotify() {
        if (isFull) {
            showNotice("Adding more than two members is still in development.");
        } else {
            addMember();
        }
    }

    function start() {
        if (selectedCityIds.length === 0) {
            setError("Choose at least one city to begin.");
            return;
        }
        onStart();
    }

    return (
        <>
            <Header onHome={onHome} />
            <main className="setup">
                <div className="setup__heading">
                    <h1 className="setup__title">Turn Your Goals Into the Right City</h1>
                </div>

                <div className="setup__sections">
                    <section className="setup-section">
                        <SectionTitle number={1}>Choose Your Members</SectionTitle>
                        <div className={`member-row member-row--${members.length}`}>
                            {members.map((member) => (
                                <MemberCard
                                    key={member.id}
                                    member={member}
                                    occupations={occupations}
                                    loadingOccupations={loadingOccupations}
                                    onOccupationChange={(occupation) => changeOccupation(member.id, occupation)}
                                    onRemove={() => removeMember(member.id)}
                                />
                            ))}
                            <AddMemberCard onAdd={addMemberOrNotify} />
                        </div>
                    </section>

                    <section className="setup-section">
                        <SectionTitle number={2}>Choose Cities</SectionTitle>
                        <div className="card city-card">
                            <div className="city-card__header">
                                <h3 className="city-card__title">Cities to explore</h3>
                                <span className="city-card__count">{selectedCityIds.length} selected</span>
                            </div>
                            <div className="city-grid">
                                {CITIES.map((city) => (
                                    <CityOption
                                        key={city.id}
                                        city={city}
                                        checked={selectedCityIds.includes(city.id)}
                                        onToggle={() => { toggleCity(city.id); setError(""); }}
                                    />
                                ))}
                            </div>
                        </div>
                    </section>
                </div>

                {loadingOccupations && <p role="status">Loading occupations…</p>}
                {loadError && <p className="setup__error" role="alert">Unable to load occupations: {loadError}</p>}
                {usingSnapshot && <p className="snapshot-notice" role="status">{OFFLINE_MESSAGE}</p>}
                <div className="setup__actions">
                    <p className="setup__error" role="alert">
                        {error}
                    </p>
                    <button className="button button--grey" type="button" onClick={() => { toggleAllCities(); setError(""); }}>
                        {allSelected ? "Clear all" : "Select all"}
                    </button>
                    <button className="button button--primary" type="button" onClick={start}>
                        Start analysis
                        <img src={ICONS.arrowRight} alt="" />
                    </button>
                </div>
            </main>
            {notice && <Notice text={notice} />}
        </>
    );
}
