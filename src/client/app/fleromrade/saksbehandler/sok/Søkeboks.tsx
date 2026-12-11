import { BodyShort, InlineMessage, VStack } from '@navikt/ds-react';
import type { OppgaveSammendragDto, SokeresultatSammendrag } from 'api/generated/los.schemas';
import { useSøk } from 'fleromrade/api/saksbehandlerQueries';
import { useOmråde } from 'fleromrade/OmrådeContext';
import type { Område } from 'fleromrade/områder';
import { useMount } from 'hooks/UseMount';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { PersonInfo } from 'saksbehandler/sokeboks/PersonInfo';
import { SøkForm } from 'saksbehandler/sokeboks/SøkForm';
import OppgaveDialog from '../oppgave/OppgaveDialog';
import OppgaveTabell from '../oppgave/OppgaveTabell';

const saksnummerEllerJournalpostId = /^(?:\w{5}|\w{7}|\d{9})$/;

const søkeetikett: Record<Område, string> = {
	K9: 'Søk på saksnummer, fødselsnummer eller journalpost-id',
	AKTIVITETSPENGER: 'Søk på saksnummer eller fødselsnummer',
	UNGDOMSPROGRAMYTELSEN: 'Søk på saksnummer eller fødselsnummer',
};

const Søkeresultat = ({
	resultat,
	onVelgOppgave,
}: {
	resultat: SokeresultatSammendrag;
	onVelgOppgave: (oppgave: OppgaveSammendragDto) => void;
}) => {
	if (resultat.type === 'IKKE_TILGANG') {
		return <BodyShort>Du har ikke tilgang til å slå opp denne personen</BodyShort>;
	}
	if (!('oppgaver' in resultat) || resultat.oppgaver.length === 0) {
		return <BodyShort>Søket ga ingen treff</BodyShort>;
	}

	const personer = new Set(resultat.oppgaver.map((oppgave) => oppgave.person?.fnr));
	const person = personer.size === 1 ? resultat.oppgaver[0].person : undefined;

	return (
		<VStack gap="space-16">
			{person && <PersonInfo person={person} />}
			<OppgaveTabell oppgaver={resultat.oppgaver} onVelgOppgave={onVelgOppgave} visBehandlingsstatus />
		</VStack>
	);
};

const Søkeboks = () => {
	const { område } = useOmråde();
	const [søkeparametere] = useSearchParams();
	const søkeordFraUrl = søkeparametere.get('sok');
	const gyldigSøkeordFraUrl =
		søkeordFraUrl && saksnummerEllerJournalpostId.test(søkeordFraUrl) ? søkeordFraUrl : undefined;
	const { søk, isPending, isError, data: resultat, reset } = useSøk();
	const [valgtOppgave, setValgtOppgave] = useState<OppgaveSammendragDto>();

	// Søker kun på søkeordet som lå i URL-en ved førstegangsvisning. Senere søk styres av skjemaet.
	useMount(() => {
		if (gyldigSøkeordFraUrl) {
			søk(gyldigSøkeordFraUrl);
		}
	});

	return (
		<VStack gap="space-16">
			<SøkForm
				label={søkeetikett[område]}
				utførSøk={({ søkeord }) => søk(søkeord)}
				loading={isPending}
				nullstillSøk={reset}
				søkeordFraUrl={gyldigSøkeordFraUrl}
			/>
			{isError && <InlineMessage status="error">Søket feilet. Prøv igjen senere.</InlineMessage>}
			{resultat && <Søkeresultat resultat={resultat} onVelgOppgave={setValgtOppgave} />}
			{valgtOppgave && <OppgaveDialog oppgave={valgtOppgave} lukk={() => setValgtOppgave(undefined)} />}
		</VStack>
	);
};

export default Søkeboks;
