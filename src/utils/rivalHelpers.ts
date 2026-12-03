import { Club } from '../types';
import { CANADIAN_MLS_CLUB_IDS, isReserveClub } from '../data/gameConstants';
import { findIconicDerbyMatch, resolveDerbyName } from '../engine/rivalryEngine';

export const assignRival = (currentClub: Club, allClubs: Club[]) => {
    // 1. Prioritize authentic iconic real-world derbies (works for both real-club mod & base-game clubs)
    const iconicMatch = findIconicDerbyMatch(currentClub, allClubs);
    if (iconicMatch) {
        return {
            id: iconicMatch.rival.id,
            name: iconicMatch.rival.name,
            wins: 0,
            draws: 0,
            losses: 0,
            derbyName: iconicMatch.derbyName,
            recentResults: [] as ('W' | 'D' | 'L')[],
            currentStreakCount: 0,
            bestWinStreak: 0,
            seasonsApart: 0,
            descEn: iconicMatch.descEn,
            descDe: iconicMatch.descEn,
        };
    }

    const isCurrentCanadianMLS = (currentClub.country === 'USA' || !currentClub.country) &&
        (CANADIAN_MLS_CLUB_IDS.includes(currentClub.id) ||
         CANADIAN_MLS_CLUB_IDS.includes(Number(currentClub.id)) ||
         (currentClub.name && (
             currentClub.name.toLowerCase().includes('toronto') ||
             currentClub.name.toLowerCase().includes('montreal') ||
             currentClub.name.toLowerCase().includes('montréal') ||
             currentClub.name.toLowerCase().includes('vancouver')
         )));

    // 2. For Canadian MLS clubs, prioritize fellow Canadian MLS clubs
    let candidates: Club[] = [];
    if (isCurrentCanadianMLS) {
        const canMlsCandidates = allClubs.filter(c =>
            c.id !== currentClub.id &&
            c.country === 'USA' &&
            (CANADIAN_MLS_CLUB_IDS.includes(c.id) ||
             CANADIAN_MLS_CLUB_IDS.includes(Number(c.id)) ||
             (c.name && (
                 c.name.toLowerCase().includes('toronto') ||
                 c.name.toLowerCase().includes('montreal') ||
                 c.name.toLowerCase().includes('montréal') ||
                 c.name.toLowerCase().includes('vancouver')
             )))
        );
        if (canMlsCandidates.length > 0) {
            candidates = canMlsCandidates;
        }
    }

    if (candidates.length === 0) {
        // Candidates in same country and NOT the same club
        candidates = allClubs.filter(c => c.country === currentClub.country && c.id !== currentClub.id);

        // Try to find same tier
        const tierCandidates = candidates.filter(c => c.tier === currentClub.tier);
        if (tierCandidates.length > 0) candidates = tierCandidates;

        // Avoid assigning a reserve team (e.g. "II") as arch rival of a senior club when senior peers exist
        if (!isReserveClub(currentClub.name)) {
            const seniorCandidates = candidates.filter(c => !c.isReserve && !isReserveClub(c.name));
            if (seniorCandidates.length > 0) candidates = seniorCandidates;
        }

        // Fallback if no clubs in same country
        if (candidates.length === 0) {
            candidates = allClubs.filter(c => c.id !== currentClub.id);
        }
    }

    const rival = candidates[Math.floor(Math.random() * candidates.length)];
    const derbyName = resolveDerbyName(currentClub.name, rival?.name, currentClub.country);
    const isCanadianDerby = (isCurrentCanadianMLS && rival && (
        CANADIAN_MLS_CLUB_IDS.includes(rival.id) ||
        CANADIAN_MLS_CLUB_IDS.includes(Number(rival.id)) ||
        (rival.name && (
            rival.name.toLowerCase().includes('toronto') ||
            rival.name.toLowerCase().includes('montreal') ||
            rival.name.toLowerCase().includes('montréal') ||
            rival.name.toLowerCase().includes('vancouver')
        ))
    )) || (currentClub.country === 'CAN' && rival?.country === 'CAN');

    const descriptionsEn = isCanadianDerby ? [
        `The Canadian Classique (401 Derby) — a fierce national rivalry where pride and supremacy in Canadian soccer are on the line.`,
        `The Voyageurs Rivalry — an electric clash between two Canadian powerhouses competing for domestic bragging rights.`
    ] : [
        `A historic local derby that divides the region. Fans demand nothing less than absolute dominance over them.`,
        `A bitter tactical rivalry that started decades ago. Matches against them are always fiercely contested.`,
        `The defining derby of your division. Every encounter packs the stands and swings season momentum.`
    ];
    const randIdx = Math.floor(Math.random() * descriptionsEn.length);

    return {
        id: rival.id,
        name: rival.name,
        wins: 0,
        draws: 0,
        losses: 0,
        derbyName,
        recentResults: [] as ('W' | 'D' | 'L')[],
        currentStreakCount: 0,
        bestWinStreak: 0,
        seasonsApart: 0,
        descEn: descriptionsEn[randIdx],
        descDe: descriptionsEn[randIdx]
    };
};
