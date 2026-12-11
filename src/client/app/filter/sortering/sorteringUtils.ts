import type { Omrader } from 'api/generated/los.schemas';
import { type EnkelOrderFelt, OppgavefilterKode, type OppgaveQuery, type OrderFelt } from 'filter/filterTsTypes';

export type Sorteringsvalg = {
	visningstekst: string;
	select: Omit<EnkelOrderFelt, 'type'>;
};

export const sorteringsvalgPerOmråde: Record<Omrader, readonly Sorteringsvalg[]> = {
	K9: [
		{
			visningstekst: 'Mottatt dato: eldste til nyeste',
			select: { område: 'K9', kode: OppgavefilterKode.MottattDato, økende: true },
		},
		{
			visningstekst: 'Mottatt dato: nyeste til eldste',
			select: { område: 'K9', kode: OppgavefilterKode.MottattDato, økende: false },
		},
		{
			visningstekst: 'Feilutbetaling: høyeste til laveste beløp (kun tilbakekreving)',
			select: { område: 'K9', kode: 'feilutbetaltBeløp', økende: false },
		},
		{
			visningstekst: 'Feilutbetalingsdato: eldste til nyeste (kun tilbakekreving)',
			select: { område: 'K9', kode: 'førsteFeilutbetalingDato', økende: true },
		},
		{
			visningstekst: 'Tidspunkt første gang hos beslutter: eldste til nyeste',
			select: { område: 'K9', kode: 'tidFørsteGangHosBeslutter', økende: true },
		},
		{
			visningstekst: 'Tidspunkt første gang hos beslutter: nyeste til eldste',
			select: { område: 'K9', kode: 'tidFørsteGangHosBeslutter', økende: false },
		},
	],
	AKTIVITETSPENGER: [
		{
			visningstekst: 'Mottatt dato: eldste til nyeste',
			select: { område: 'AKTIVITETSPENGER', kode: OppgavefilterKode.MottattDato, økende: true },
		},
		{
			visningstekst: 'Mottatt dato: nyeste til eldste',
			select: { område: 'AKTIVITETSPENGER', kode: OppgavefilterKode.MottattDato, økende: false },
		},
		{
			visningstekst: 'Tidspunkt første gang hos beslutter: eldste til nyeste',
			select: { område: 'AKTIVITETSPENGER', kode: 'tidFørsteGangHosBeslutter', økende: true },
		},
		{
			visningstekst: 'Tidspunkt første gang hos beslutter: nyeste til eldste',
			select: { område: 'AKTIVITETSPENGER', kode: 'tidFørsteGangHosBeslutter', økende: false },
		},
	],
	UNGDOMSPROGRAMYTELSEN: [
		{
			visningstekst: 'Mottatt dato: eldste til nyeste',
			select: { område: 'UNGDOMSPROGRAMYTELSEN', kode: OppgavefilterKode.MottattDato, økende: true },
		},
		{
			visningstekst: 'Mottatt dato: nyeste til eldste',
			select: { område: 'UNGDOMSPROGRAMYTELSEN', kode: OppgavefilterKode.MottattDato, økende: false },
		},
		{
			visningstekst: 'Tidspunkt første gang hos beslutter: eldste til nyeste',
			select: { område: 'UNGDOMSPROGRAMYTELSEN', kode: 'tidFørsteGangHosBeslutter', økende: true },
		},
		{
			visningstekst: 'Tidspunkt første gang hos beslutter: nyeste til eldste',
			select: { område: 'UNGDOMSPROGRAMYTELSEN', kode: 'tidFørsteGangHosBeslutter', økende: false },
		},
	],
};

export const sorteringsverdi = ({ område, kode, økende }: Sorteringsvalg['select']) =>
	JSON.stringify([område, kode, økende]);

export const finnSorteringsvalg = (order: readonly OrderFelt[], alternativer: readonly Sorteringsvalg[]) => {
	const [sortering] = order;
	if (order.length !== 1 || sortering.type !== 'enkel') return undefined;

	const verdi = sorteringsverdi(sortering);
	return alternativer.find(({ select }) => sorteringsverdi(select) === verdi);
};

export const rettFeilOmrådeForMottattDato = (query: OppgaveQuery, alternativer: readonly Sorteringsvalg[]) => {
	const [sortering] = query.order;
	if (
		query.order.length !== 1 ||
		sortering.type !== 'enkel' ||
		sortering.område !== 'K9' ||
		sortering.kode !== OppgavefilterKode.MottattDato ||
		finnSorteringsvalg(query.order, alternativer)
	) {
		return query;
	}

	const gyldigValg = alternativer.find(
		({ select }) => select.kode === OppgavefilterKode.MottattDato && select.økende === sortering.økende,
	);
	if (!gyldigValg) return query;

	return { ...query, order: [{ ...sortering, ...gyldigValg.select }] };
};
