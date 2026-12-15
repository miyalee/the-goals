import TruncatedText from "./TruncatedText.tsx";
import type { Member } from "../data.ts";
import { AVATARS, ICONS } from "../assets.ts";

export function Avatar({ memberId, size }: { memberId: Member["id"]; size: number }) {
    return <img className={`avatar avatar--${size}`} src={AVATARS[memberId]} alt="" />;
}

export function Header({ onHome }: { onHome: () => void }) {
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

export function Person({ member, size }: { member: Member; size: number }) {
    return (
        <span className={`person person--${member.id}`}>
            <Avatar memberId={member.id} size={size} />
            <strong className="person__name">{member.name}</strong>
            <TruncatedText className="person__occupation" text={member.occupation.title} />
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
