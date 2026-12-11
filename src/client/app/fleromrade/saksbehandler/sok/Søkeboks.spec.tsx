import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
	useEndreReservasjoner,
	useHentAktivReservasjon,
	useHentSaksbehandlereForReservasjon,
	useLagreSisteOppgave,
	useOpphevReservasjoner,
	useReserverOppgave,
	useReserverOppgaveForSaksbehandler,
	useSøkEtterOppgaver,
} from 'api/generated/los';
import type { SokeresultatSammendrag } from 'api/generated/los.schemas';
import { useInnloggetBruker } from 'fleromrade/api/innloggetBrukerQueries';
import {
	mutationResultat,
	mutationSomLykkes,
	queryResultat,
	renderMedOmråde,
	stubNavigering,
} from 'fleromrade/testUtils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { innloggetBruker, lagOppgaveSammendrag, lagReservasjon } from '../testdata';
import Søkeboks from './Søkeboks';

vi.mock('api/generated/los');
vi.mock('fleromrade/api/innloggetBrukerQueries', () => ({ useInnloggetBruker: vi.fn() }));

const medSøkeresultat = (resultat: SokeresultatSammendrag | undefined) => {
	const søk = mutationResultat({ data: resultat });
	vi.mocked(useSøkEtterOppgaver).mockReturnValue(søk);
	return (søk as { mutate: ReturnType<typeof vi.fn> }).mutate;
};

beforeEach(() => {
	vi.mocked(useInnloggetBruker).mockReturnValue(queryResultat(innloggetBruker));
	vi.mocked(useHentAktivReservasjon).mockReturnValue(queryResultat(null));
	vi.mocked(useLagreSisteOppgave).mockReturnValue(mutationSomLykkes());
	vi.mocked(useReserverOppgave).mockReturnValue(mutationResultat());
	vi.mocked(useReserverOppgaveForSaksbehandler).mockReturnValue(mutationResultat());
	vi.mocked(useHentSaksbehandlereForReservasjon).mockReturnValue(queryResultat([]));
	vi.mocked(useEndreReservasjoner).mockReturnValue(mutationResultat());
	vi.mocked(useOpphevReservasjoner).mockReturnValue(mutationResultat());
});

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('Søkeboks', () => {
	it('beskriver hva det kan søkes på i området', () => {
		medSøkeresultat(undefined);
		const { unmount } = renderMedOmråde(<Søkeboks />);
		// Aktivitetspenger har ikke søk på journalpost-id.
		expect(screen.getByRole('searchbox', { name: 'Søk på saksnummer eller fødselsnummer' })).toBeInTheDocument();
		unmount();

		renderMedOmråde(<Søkeboks />, { sti: '/k9', område: 'K9' });
		expect(
			screen.getByRole('searchbox', { name: 'Søk på saksnummer, fødselsnummer eller journalpost-id' }),
		).toBeInTheDocument();
	});

	it('søker i området med renset søkeord', async () => {
		const user = userEvent.setup();
		const søk = medSøkeresultat(undefined);

		renderMedOmråde(<Søkeboks />);
		await user.type(screen.getByRole('searchbox'), 'abc-12');
		await user.click(screen.getByRole('button', { name: 'Søk' }));

		expect(søk).toHaveBeenCalledWith({ omrade: 'akt', data: { søkeord: 'abc12' } });
	});

	it('søker på søkeordet i URL-en ved første visning', () => {
		const søk = medSøkeresultat(undefined);

		renderMedOmråde(<Søkeboks />, { sti: '/avp?sok=ABC12' });

		expect(søk).toHaveBeenCalledWith({ omrade: 'akt', data: { søkeord: 'ABC12' } });
	});

	it('søker i ungdomsprogramytelsen med områdets API-segment', async () => {
		const user = userEvent.setup();
		const søk = medSøkeresultat(undefined);

		renderMedOmråde(<Søkeboks />, { sti: '/ung', område: 'UNGDOMSPROGRAMYTELSEN' });
		await user.type(screen.getByRole('searchbox', { name: 'Søk på saksnummer eller fødselsnummer' }), 'ABC12');
		await user.click(screen.getByRole('button', { name: 'Søk' }));

		expect(søk).toHaveBeenCalledWith({ omrade: 'ung', data: { søkeord: 'ABC12' } });
	});

	it('viser personen og oppgavene i søkeresultatet, med behandlingsstatus i tillegg til kolonnene i reserverte oppgaver', () => {
		medSøkeresultat({
			type: 'MED_RESULTAT',
			oppgaver: [
				lagOppgaveSammendrag(),
				lagOppgaveSammendrag({
					saksnummer: 'LUK99',
					oppgaveNøkkel: {
						oppgaveEksternId: 'lukket',
						oppgaveTypeEksternId: 'k9sak',
						områdeEksternId: 'AKTIVITETSPENGER',
					},
					oppgavestatus: { kode: 'LUKKET', navn: 'Lukket' },
				}),
			],
		} as SokeresultatSammendrag);

		renderMedOmråde(<Søkeboks />);

		expect(screen.getByRole('heading', { name: 'Kari Nordmann' })).toBeInTheDocument();
		expect(screen.getAllByRole('columnheader').map((kolonne) => kolonne.textContent)).toEqual([
			'Søker',
			'Sak',
			'Behandlingstype',
			'Oppgave opprettet',
			'Behandlingsstatus',
			'Åpne oppgave',
		]);
		const [søker, sak, behandlingstype, opprettet, behandlingsstatus] = within(
			screen.getAllByRole('row')[1],
		).getAllByRole('cell');
		expect(søker).toHaveTextContent('Kari Nordmann01234567890');
		expect(sak).toHaveTextContent('ABC12 (2026)');
		expect(within(søker).queryByRole('button')).not.toBeInTheDocument();
		expect(within(sak).queryByRole('button')).not.toBeInTheDocument();
		expect(behandlingstype).toHaveTextContent('FørstegangsbehandlingAktivitetspenger');
		expect(behandlingsstatus).toHaveTextContent(/^Utredes$/);
		expect(opprettet).toHaveTextContent('07.09.2026');
		expect(within(screen.getAllByRole('row')[2]).getAllByRole('cell')[1]).toHaveTextContent('Lukket');
	});

	it('forteller når søket ikke ga treff eller brukeren mangler tilgang', () => {
		medSøkeresultat({ type: 'TOMT_RESULTAT' });
		const { unmount } = renderMedOmråde(<Søkeboks />);
		expect(screen.getByText('Søket ga ingen treff')).toBeInTheDocument();
		unmount();

		medSøkeresultat({ type: 'IKKE_TILGANG' });
		renderMedOmråde(<Søkeboks />);
		expect(screen.getByText('Du har ikke tilgang til å slå opp denne personen')).toBeInTheDocument();
	});

	it('viser søker og sak med kopiknapper i oppgavemodalen, ikke i søkeresultatet', async () => {
		const user = userEvent.setup();
		medSøkeresultat({ type: 'MED_RESULTAT', oppgaver: [lagOppgaveSammendrag()] } as SokeresultatSammendrag);
		renderMedOmråde(<Søkeboks />);
		expect(screen.queryByRole('button', { name: 'Kopier saksnummer' })).not.toBeInTheDocument();
		await user.click(screen.getByRole('row', { name: /ABC12/ }));
		const modal = screen.getByRole('dialog');
		expect(within(modal).getByText('Søker')).toBeInTheDocument();
		expect(within(modal).getByText('Kari Nordmann')).toBeInTheDocument();
		expect(within(modal).getByText('Sak')).toBeInTheDocument();
		expect(within(modal).getByText('ABC12')).toBeInTheDocument();
		expect(within(modal).getByRole('button', { name: 'Kopier fødselsnummer' })).toBeInTheDocument();
		await user.click(within(modal).getByRole('button', { name: 'Kopier saksnummer' }));
		expect(modal).toBeInTheDocument();
	});

	it('åpner fra modalen uten å reservere', async () => {
		const user = userEvent.setup();
		const assign = stubNavigering();
		const reserver = mutationResultat();
		vi.mocked(useReserverOppgave).mockReturnValue(reserver);
		medSøkeresultat({ type: 'MED_RESULTAT', oppgaver: [lagOppgaveSammendrag()] } as SokeresultatSammendrag);
		renderMedOmråde(<Søkeboks />);
		await user.click(screen.getByRole('row', { name: /ABC12/ }));
		expect(screen.getByRole('dialog', { name: 'Oppgaven er ikke reservert' })).toBeInTheDocument();
		await user.click(screen.getByRole('button', { name: 'Åpne oppgave' }));
		expect((reserver as { mutateAsync: ReturnType<typeof vi.fn> }).mutateAsync).not.toHaveBeenCalled();
		expect(assign).toHaveBeenCalledWith(lagOppgaveSammendrag().oppgavebehandlingsUrl);
	});

	it('reserverer, lagrer i siste oppgaver og åpner oppgaven i fagsystemet', async () => {
		const user = userEvent.setup();
		const assign = stubNavigering();
		const reserver = mutationSomLykkes({ erReservertAvInnloggetBruker: true });
		vi.mocked(useReserverOppgave).mockReturnValue(reserver);
		const lagre = mutationSomLykkes();
		vi.mocked(useLagreSisteOppgave).mockReturnValue(lagre);
		medSøkeresultat({ type: 'MED_RESULTAT', oppgaver: [lagOppgaveSammendrag()] } as SokeresultatSammendrag);

		renderMedOmråde(<Søkeboks />);
		await user.click(screen.getByRole('row', { name: /ABC12/ }));
		await user.click(screen.getByRole('button', { name: 'Reserver og åpne oppgave' }));

		const oppgaveNøkkel = lagOppgaveSammendrag().oppgaveNøkkel;
		expect((reserver as { mutateAsync: ReturnType<typeof vi.fn> }).mutateAsync).toHaveBeenCalledWith({
			omrade: 'akt',
			data: {
				oppgaveEksternId: oppgaveNøkkel.oppgaveEksternId,
				oppgaveTypeEksternId: oppgaveNøkkel.oppgaveTypeEksternId,
			},
		});
		expect((lagre as { mutateAsync: ReturnType<typeof vi.fn> }).mutateAsync).toHaveBeenCalledWith({
			omrade: 'akt',
			data: oppgaveNøkkel,
		});
		expect(assign).toHaveBeenCalledWith('http://localhost:9000/fagsak/ABC12/');
	});

	it('åpner ikke oppgaven når noen andre rakk å reservere den', async () => {
		const user = userEvent.setup();
		const assign = stubNavigering();
		vi.mocked(useReserverOppgave).mockReturnValue(
			mutationSomLykkes({ erReservertAvInnloggetBruker: false, reservertAvNavn: 'Saksbehandler Lars' }),
		);
		medSøkeresultat({ type: 'MED_RESULTAT', oppgaver: [lagOppgaveSammendrag()] } as SokeresultatSammendrag);

		renderMedOmråde(<Søkeboks />);
		await user.click(screen.getByRole('row', { name: /ABC12/ }));
		await user.click(screen.getByRole('button', { name: 'Reserver og åpne oppgave' }));

		expect(screen.getByText('Oppgaven ble reservert av Saksbehandler Lars.')).toBeInTheDocument();
		expect(assign).not.toHaveBeenCalled();
	});

	it('lar brukeren overta en reservasjon fra en annen saksbehandler', async () => {
		const user = userEvent.setup();
		stubNavigering();
		vi.mocked(useHentAktivReservasjon).mockReturnValue(
			queryResultat(lagReservasjon({ reservertAvIdent: 'Z999999', reservertAvNavn: 'Saksbehandler Lars' })),
		);
		const endre = mutationSomLykkes();
		vi.mocked(useEndreReservasjoner).mockReturnValue(endre);
		medSøkeresultat({ type: 'MED_RESULTAT', oppgaver: [lagOppgaveSammendrag()] } as SokeresultatSammendrag);

		renderMedOmråde(<Søkeboks />);
		await user.click(screen.getByRole('row', { name: /ABC12/ }));
		await user.click(screen.getByRole('button', { name: 'Overta reservasjon og åpne oppgave' }));

		expect((endre as { mutate: ReturnType<typeof vi.fn> }).mutate).toHaveBeenCalledWith(
			{ omrade: 'akt', data: [{ reservasjonsnøkkel: 'reservasjon-1', brukerIdent: 'Z123456' }] },
			expect.anything(),
		);
	});

	it('kan åpne oppgaven igjen etter at den er lagt tilbake i kø', async () => {
		const user = userEvent.setup();
		vi.mocked(useHentAktivReservasjon).mockReturnValue(queryResultat(lagReservasjon()));
		// Etter at reservasjonen er opphevet, fjernes den fra cachen og hentes på nytt.
		const opphev = mutationResultat({
			mutate: vi.fn((_variabler: unknown, options?: { onSuccess?: () => void }) => {
				vi.mocked(useHentAktivReservasjon).mockReturnValue(
					queryResultat(undefined, { isPending: true, isSuccess: false }),
				);
				options?.onSuccess?.();
			}),
		});
		vi.mocked(useOpphevReservasjoner).mockReturnValue(opphev);
		medSøkeresultat({ type: 'MED_RESULTAT', oppgaver: [lagOppgaveSammendrag()] } as SokeresultatSammendrag);

		renderMedOmråde(<Søkeboks />);
		await user.click(screen.getByRole('row', { name: /ABC12/ }));
		await user.click(screen.getByRole('button', { name: 'Legg tilbake i kø' }));
		await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

		vi.mocked(useHentAktivReservasjon).mockReturnValue(queryResultat(null));
		await user.click(screen.getByRole('row', { name: /ABC12/ }));

		expect(await screen.findByRole('button', { name: 'Reserver og åpne oppgave' })).toBeInTheDocument();
	});

	it('åpner oppgavemodalen med tastaturet og returnerer fokus ved Escape', async () => {
		const user = userEvent.setup();
		medSøkeresultat({ type: 'MED_RESULTAT', oppgaver: [lagOppgaveSammendrag()] } as SokeresultatSammendrag);

		renderMedOmråde(<Søkeboks />);
		const menyknapp = screen.getByRole('row', { name: /ABC12/ });
		menyknapp.focus();
		await user.keyboard('{Enter}');

		await waitFor(() => expect(screen.getByRole('dialog')).toHaveFocus());
		await user.keyboard('{Escape}');
		await waitFor(() => expect(menyknapp).toHaveFocus());
	});

	it('henter aktiv reservasjon for oppgaven i området', async () => {
		const user = userEvent.setup();
		medSøkeresultat({ type: 'MED_RESULTAT', oppgaver: [lagOppgaveSammendrag()] } as SokeresultatSammendrag);

		renderMedOmråde(<Søkeboks />);
		await user.click(screen.getByRole('row', { name: /ABC12/ }));

		expect(useHentAktivReservasjon).toHaveBeenCalledWith(
			'akt',
			{ oppgaveEksternId: 'oppgave-1', oppgaveTypeEksternId: 'k9sak' },
			expect.anything(),
		);
	});

	it('tilbyr ikke reservering når aktiv reservasjon ikke kunne hentes', async () => {
		const user = userEvent.setup();
		vi.mocked(useHentAktivReservasjon).mockReturnValue(queryResultat(undefined, { isError: true, isSuccess: false }));
		medSøkeresultat({ type: 'MED_RESULTAT', oppgaver: [lagOppgaveSammendrag()] } as SokeresultatSammendrag);
		renderMedOmråde(<Søkeboks />);

		await user.click(screen.getByRole('row', { name: /ABC12/ }));

		expect(screen.getByRole('alert')).toHaveTextContent('Kunne ikke hente oppgavens reservasjon eller tilganger.');
		expect(screen.queryByRole('button', { name: 'Reserver og åpne oppgave' })).not.toBeInTheDocument();
	});
});
