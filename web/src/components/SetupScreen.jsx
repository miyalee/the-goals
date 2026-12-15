import { useState } from "react";
import { CITIES, MEMBERS, MEMBER_TAGS, OCCUPATIONS } from "../data.js";
import { ICONS } from "../assets.js";
import { Avatar, Header } from "./common.jsx";

function SectionTitle({ number, children }) {
    return (
        <h2 className="setup-section__title">
            <span className="number-badge number-badge--grey">{number}</span>
            {children}
        </h2>
    );
}

function MemberCard({ member, hasPartner, onOccupationChange, onRemove }) {
    const tagCount = member.isYou && !hasPartner ? 4 : 2;
    const tags = MEMBER_TAGS.slice(0, tagCount);

    return (
        <section className="member-card" aria-label={member.name}>
            <div className="member-card__identity">
                <Avatar memberId={member.id} size={46} />
                <div className="member-card__text">
                    <div className="member-card__name-row">
                        <h3 className="member-card__name">{member.name}</h3>
                        {member.isYou && <span className="member-card__you">You</span>}
                    </div>
                    <div className="member-card__tags">
                        {tags.map((tag, index) => (
                            <span className="member-tag" key={index}>
                                {tag}
                            </span>
                        ))}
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
                    value={member.occupation}
                    onChange={(event) => onOccupationChange(event.target.value)}
                >
                    {OCCUPATIONS.map((occupation) => (
                        <option value={occupation.id} key={occupation.id}>
                            {occupation.label}
                        </option>
                    ))}
                </select>
                <img className="select__chevron" src={ICONS.chevronDown} alt="" />
            </div>
        </section>
    );
}

function AddMemberCard({ isFull, onAdd }) {
    return (
        <button
            className={`add-member-card ${isFull ? "is-full" : ""}`}
            type="button"
            onClick={onAdd}
            aria-disabled={isFull || undefined}
            title={isFull ? "This demo supports up to two members" : undefined}
        >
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

function CityOption({ city, checked, onToggle }) {
    return (
        <label className="city-option">
            <input
                className="city-option__input"
                type="checkbox"
                checked={checked}
                onChange={(event) => onToggle(city, event.target.checked)}
            />
            <span className="city-option__box">
                <img src={ICONS.checkboxCheck} alt="" />
            </span>
            <span className="city-option__name">{city}</span>
        </label>
    );
}

export default function SetupScreen({ members, setMembers, cities, setCities, onHome, onStart }) {
    const [error, setError] = useState("");
    const allSelected = cities.length === CITIES.length;
    const isFull = members.length === Object.keys(MEMBERS).length;

    function addMember() {
        if (!isFull) {
            setMembers([...members, { ...MEMBERS.alex }]);
        }
    }

    function changeOccupation(memberId, occupation) {
        setMembers(members.map((member) => (member.id === memberId ? { ...member, occupation } : member)));
    }

    // Keep the original city order, whatever order they are ticked in
    function toggleCity(city, checked) {
        setCities(CITIES.filter((item) => (item === city ? checked : cities.includes(item))));
        setError("");
    }

    function toggleAll() {
        setCities(allSelected ? [] : CITIES);
        setError("");
    }

    function start() {
        if (cities.length === 0) {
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
                    <h1 className="setup__title">Find the Place That Fits You Both</h1>
                    <p className="setup__subtitle">The best way to navigate your Next chapter, Together</p>
                </div>

                <div className="setup__sections">
                    <section className="setup-section">
                        <SectionTitle number={1}>Choose Your Members</SectionTitle>
                        <div className={`member-row member-row--${members.length}`}>
                            {members.map((member) => (
                                <MemberCard
                                    key={member.id}
                                    member={member}
                                    hasPartner={members.length > 1}
                                    onOccupationChange={(occupation) => changeOccupation(member.id, occupation)}
                                    onRemove={() => setMembers([members[0]])}
                                />
                            ))}
                            <AddMemberCard isFull={isFull} onAdd={addMember} />
                        </div>
                    </section>

                    <section className="setup-section">
                        <SectionTitle number={2}>Choose Cities</SectionTitle>
                        <div className="card city-card">
                            <div className="city-card__header">
                                <h3 className="city-card__title">Cities to explore</h3>
                                <span className="city-card__count">{cities.length} selected</span>
                            </div>
                            <div className="city-grid">
                                {CITIES.map((city) => (
                                    <CityOption
                                        key={city}
                                        city={city}
                                        checked={cities.includes(city)}
                                        onToggle={toggleCity}
                                    />
                                ))}
                            </div>
                        </div>
                    </section>
                </div>

                <div className="setup__actions">
                    <p className="setup__error" role="alert">
                        {error}
                    </p>
                    <button className="button button--grey" type="button" onClick={toggleAll}>
                        {allSelected ? "Clear all" : "Select all"}
                    </button>
                    <button className="button button--primary" type="button" onClick={start}>
                        Start analysis
                        <img src={ICONS.arrowRight} alt="" />
                    </button>
                </div>
            </main>
        </>
    );
}
