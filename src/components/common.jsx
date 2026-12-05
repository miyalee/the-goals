import { MEMBERS, OCCUPATIONS } from "../data.js";
import { AVATARS, ICONS } from "../assets.js";

export function Avatar({ memberId, size }) {
    return <img className={`avatar avatar--${size}`} src={AVATARS[memberId]} alt="" />;
}

export function Header({ onHome }) {
    return (
        <header className="app-header">
            <div className="app-header__inner">
                <button className="brand" type="button" onClick={onHome} aria-label="The Goals, back to analysis setup">
                    <span className="brand__mark">
                        <img src={ICONS.logo} alt="" />
                    </span>
                    <strong className="brand__name">The Goals</strong>
                </button>

                <div className="user-chip">
                    <Avatar memberId="maya" size={29} />
                    <span className="user-chip__name">Maya</span>
                </div>
            </div>
        </header>
    );
}

export function Person({ memberId, size }) {
    const member = MEMBERS[memberId];
    const occupation = OCCUPATIONS.find((item) => item.id === member.occupation);

    return (
        <span className={`person person--${memberId}`}>
            <Avatar memberId={memberId} size={size} />
            <strong className="person__name">{member.name}</strong>
            <span className="person__occupation">{occupation.label}</span>
        </span>
    );
}

export function HelpBadge() {
    return (
        <span className="help-badge" title="How this score works" aria-label="How this score works">
            ?
        </span>
    );
}
