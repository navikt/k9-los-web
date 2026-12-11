import type { Omrader, OmradeUrlSegment } from 'api/generated/los.schemas';

export type Område = Extract<Omrader, 'K9' | 'AKTIVITETSPENGER' | 'UNGDOMSPROGRAMYTELSEN'>;

export const områdenavn: Record<Område, string> = {
	K9: 'Pleiepenger, omsorgspenger og opplæringspenger',
	AKTIVITETSPENGER: 'Aktivitetspenger',
	UNGDOMSPROGRAMYTELSEN: 'Ungdomsprogramytelsen',
};

export const urlSegmentForOmråde: Record<Område, OmradeUrlSegment> = {
	K9: 'k9',
	AKTIVITETSPENGER: 'akt',
	UNGDOMSPROGRAMYTELSEN: 'ung',
};

export const k9LegacySti = '/k9-legacy';

/** Rotstien for hvert område på nytt API. */
export const basisstiForOmråde: Record<Område, string> = {
	K9: '/k9',
	AKTIVITETSPENGER: '/avp',
	UNGDOMSPROGRAMYTELSEN: '/ung',
};
