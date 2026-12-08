import type { Omrader, OmradeUrlSegment } from 'api/generated/los.schemas';

export type Område = Extract<Omrader, 'K9' | 'AKTIVITETSPENGER'>;

export const områdenavn: Record<Område, string> = {
	K9: 'Pleiepenger, omsorgspenger og opplæringspenger',
	AKTIVITETSPENGER: 'Aktivitetspenger',
};

export const urlSegmentForOmråde: Record<Område, OmradeUrlSegment> = {
	K9: 'k9',
	AKTIVITETSPENGER: 'akt',
};

export const k9LegacySti = '/k9-legacy';

/** Rotstien for hvert område på nytt API. */
export const basisstiForOmråde: Record<Område, string> = {
	K9: '/k9',
	AKTIVITETSPENGER: '/avp',
};
