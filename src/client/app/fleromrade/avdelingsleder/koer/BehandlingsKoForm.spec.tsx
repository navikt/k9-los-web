import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AppContext from 'app/AppContext';
import {
	type FeltverdiOppgavefilter,
	type Oppgavefelt,
	OppgavefilterKode,
	Synlighet,
	TolkesSom,
	type Verdiforklaring,
} from 'filter/filterTsTypes';
import {
	useHentSaksbehandlereAvdelingsleder,
	useKo,
	useOppdaterKøMutation,
} from 'fleromrade/api/avdelingslederQueries';
import { useHentAntallOppgaver, useValiderOppgaveQuery } from 'fleromrade/api/oppgaveQueries';
import { tilKlientQuery } from 'fleromrade/api/oppgaveQuery';
import { OmrådeProvider } from 'fleromrade/OmrådeContext';
import type { Område } from 'fleromrade/områder';
import { lagKø } from 'fleromrade/saksbehandler/testdata';
import { mutationResultat, mutationSomLykkes, queryResultat, renderMedOmråde } from 'fleromrade/testUtils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import BehandlingsKoForm from './BehandlingsKoForm';

vi.mock('fleromrade/api/avdelingslederQueries');
vi.mock('fleromrade/api/oppgaveQueries');

const lagre = vi.fn();

const visSkjema = (felter: Oppgavefelt[] = [], område?: Område) =>
	renderMedOmråde(
		<AppContext.Provider value={{ felter }}>
			<BehandlingsKoForm id="1" ekspandert lukk={vi.fn()} />
		</AppContext.Provider>,
		{ område },
	);

beforeEach(() => {
	vi.clearAllMocks();
	vi.mocked(useKo).mockReturnValue(queryResultat({ ...lagKø(), id: '1' }));
	vi.mocked(useHentSaksbehandlereAvdelingsleder).mockReturnValue(queryResultat([]));
	vi.mocked(useOppdaterKøMutation).mockReturnValue(mutationResultat({ mutate: lagre }));
});

describe('Personbeskyttelse', () => {
	const personbeskyttelse = (valg: [string, string][]): Oppgavefelt => ({
		område: null,
		kode: OppgavefilterKode.Personbeskyttelse,
		visningsnavn: 'Personbeskyttelse',
		synlighet: Synlighet.OverStreken,
		tolkes_som: TolkesSom.String,
		listetype: false,
		verdiforklaringerErUttømmende: true,
		verdiforklaringer: valg.map<Verdiforklaring>(([verdi, visningsnavn]) => ({
			verdi,
			visningsnavn,
			gruppering: undefined,
			synlighet: Synlighet.OverStreken,
			rekkefølge: undefined,
		})),
	});
	const visKriterieskjema = (
		skjermet: boolean,
		filter: FeltverdiOppgavefilter,
		valgFraBackend: [string, string][] = [
			['KODE7', 'Kode 7'],
			['EGEN_ANSATT', 'Egen ansatt'],
		],
	) => {
		const oppgaveQuery = tilKlientQuery({ filtere: [filter], select: [], order: [] });
		vi.mocked(useKo).mockReturnValue(queryResultat(lagKø({ skjermet, oppgaveQuery })));
		visSkjema([personbeskyttelse(valgFraBackend)]);
	};

	beforeEach(() => {
		vi.mocked(useValiderOppgaveQuery).mockReturnValue(mutationSomLykkes(true));
		vi.mocked(useHentAntallOppgaver).mockReturnValue(mutationResultat());
	});

	it('viser bare Kode 7 og Egen ansatt som valg i en vanlig kø og lagrer gjenværende verdi', async () => {
		const user = userEvent.setup();
		const filter: FeltverdiOppgavefilter = {
			type: 'feltverdi',
			område: null,
			kode: OppgavefilterKode.Personbeskyttelse,
			operator: 'NOT_IN',
			verdi: ['KODE7', 'EGEN_ANSATT'],
		};
		visKriterieskjema(false, filter);
		await user.click(screen.getByRole('button', { name: 'Legge til, se og endre kriterier' }));

		const verdiVelger = screen.getByRole('combobox', { name: 'Personbeskyttelse' });
		await user.click(verdiVelger);
		expect(screen.getByRole('option', { name: 'Kode 7' })).toHaveAttribute('aria-selected', 'true');
		expect(screen.getByRole('option', { name: 'Egen ansatt' })).toHaveAttribute('aria-selected', 'true');
		expect(screen.queryByRole('option', { name: 'Kode 6' })).not.toBeInTheDocument();
		expect(screen.queryByRole('option', { name: 'Alle' })).not.toBeInTheDocument();

		await user.click(screen.getByRole('option', { name: 'Kode 7' }));
		await user.click(screen.getByRole('button', { name: 'Lagre' }));
		expect(lagre).toHaveBeenCalledWith(
			expect.objectContaining({
				oppgaveQuery: { filtere: [{ ...filter, verdi: ['EGEN_ANSATT'] }], select: [], order: [] },
			}),
		);
	});

	it('lar brukeren legge til Kode 6 på nytt når det er eneste valg fra backend', async () => {
		const user = userEvent.setup();
		const filter: FeltverdiOppgavefilter = {
			type: 'feltverdi',
			område: null,
			kode: OppgavefilterKode.Personbeskyttelse,
			operator: 'IN',
			verdi: ['KODE6'],
		};
		visKriterieskjema(true, filter, [['KODE6', 'Kode 6']]);
		await user.click(screen.getByRole('button', { name: 'Legge til, se og endre kriterier' }));

		await user.click(screen.getByRole('button', { name: 'Fjern kriteriet Personbeskyttelse' }));
		await user.click(screen.getByRole('button', { name: 'Legg til nytt kriterie' }));
		await user.click(screen.getByRole('combobox', { name: 'Velg kriterie:' }));
		await user.click(screen.getByRole('option', { name: 'Personbeskyttelse' }));
		await user.click(screen.getByRole('button', { name: 'Legg til' }));
		await user.click(screen.getByRole('combobox', { name: 'Personbeskyttelse' }));
		const verdiliste = within(screen.getByRole('listbox'));
		expect(verdiliste.getAllByRole('option')).toHaveLength(1);
		await user.click(verdiliste.getByRole('option', { name: 'Kode 6', selected: false }));
		await user.click(screen.getByRole('button', { name: 'Lagre' }));
		expect(lagre).toHaveBeenCalledWith(
			expect.objectContaining({ oppgaveQuery: { filtere: [filter], select: [], order: [] } }),
		);
	});

	it('kan lagre en kø uten personbeskyttelse', async () => {
		const user = userEvent.setup();
		visKriterieskjema(false, {
			type: 'feltverdi',
			område: null,
			kode: OppgavefilterKode.Personbeskyttelse,
			operator: 'NOT_IN',
			verdi: ['KODE7', 'EGEN_ANSATT'],
		});
		await user.click(screen.getByRole('button', { name: 'Legge til, se og endre kriterier' }));
		await user.click(screen.getByRole('button', { name: 'Fjern kriteriet Personbeskyttelse' }));
		await user.click(screen.getByRole('button', { name: 'Lagre' }));
		expect(lagre).toHaveBeenCalledWith(
			expect.objectContaining({ oppgaveQuery: { filtere: [], select: [], order: [] } }),
		);
	});
});

describe('Fritt valg av oppgave', () => {
	it('skjuler avkrysningsboksen for K9 og beholder lagret verdi ved endring av køen', async () => {
		const user = userEvent.setup();
		vi.mocked(useKo).mockReturnValue(queryResultat(lagKø({ frittValgAvOppgave: true })));
		visSkjema([], 'K9');

		expect(screen.queryByRole('checkbox', { name: /^Fritt valg av oppgave/ })).not.toBeInTheDocument();
		await user.type(screen.getByRole('textbox', { name: 'Beskrivelse' }), 'Ny beskrivelse');
		await user.click(screen.getByRole('button', { name: 'Lagre oppgavekø' }));

		expect(lagre).toHaveBeenCalledWith(expect.objectContaining({ frittValgAvOppgave: true }));
	});

	it('er av som standard og lagres sammen med oppgavekøen', async () => {
		const user = userEvent.setup();
		visSkjema();
		const bryter = screen.getByRole('checkbox', { name: /^Fritt valg av oppgave/ });
		expect(bryter).not.toBeChecked();
		expect(screen.getByRole('button', { name: 'Lagre oppgavekø' })).toBeDisabled();
		await user.click(bryter);
		expect(screen.getByText(/Du har gjort endringer i køen/)).toBeInTheDocument();
		await user.click(screen.getByRole('button', { name: 'Lagre oppgavekø' }));

		expect(lagre).toHaveBeenCalledWith(expect.objectContaining({ id: '1', frittValgAvOppgave: true }));
	});

	it('viser lagret verdi og kan slå den av', async () => {
		const user = userEvent.setup();
		vi.mocked(useKo).mockReturnValue(queryResultat({ ...lagKø({ frittValgAvOppgave: true }), id: '1' }));
		visSkjema();
		const bryter = screen.getByRole('checkbox', { name: /^Fritt valg av oppgave/ });
		expect(bryter).toBeChecked();
		await user.click(bryter);
		await user.click(screen.getByRole('button', { name: 'Lagre oppgavekø' }));

		expect(lagre).toHaveBeenCalledWith(expect.objectContaining({ frittValgAvOppgave: false }));
	});

	it('er av når feltet mangler i køen', () => {
		vi.mocked(useKo).mockReturnValue(queryResultat({ ...lagKø(), id: '1', frittValgAvOppgave: undefined }));
		visSkjema();
		expect(screen.getByRole('checkbox', { name: /^Fritt valg av oppgave/ })).not.toBeChecked();
	});

	it('forkaster ulagret verdi når skjemaet lukkes og åpnes igjen', async () => {
		const user = userEvent.setup();
		const skjema = (ekspandert: boolean) => (
			<AppContext.Provider value={{ felter: [] }}>
				<BehandlingsKoForm id="1" ekspandert={ekspandert} lukk={vi.fn()} />
			</AppContext.Provider>
		);
		const { rerender } = render(skjema(true), {
			wrapper: ({ children }) => <OmrådeProvider område="AKTIVITETSPENGER">{children}</OmrådeProvider>,
		});
		await user.click(screen.getByRole('checkbox', { name: /^Fritt valg av oppgave/ }));
		rerender(skjema(false));
		rerender(skjema(true));

		expect(screen.getByRole('checkbox', { name: /^Fritt valg av oppgave/ })).not.toBeChecked();
		expect(lagre).not.toHaveBeenCalled();
	});
});
