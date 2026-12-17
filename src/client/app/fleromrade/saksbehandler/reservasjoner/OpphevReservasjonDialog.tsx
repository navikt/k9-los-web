import { BodyShort, Button, Dialog, InlineMessage, VStack } from '@navikt/ds-react';
import { useOpphevReservasjoner } from 'fleromrade/api/saksbehandlerQueries';

interface Props {
	reservasjonsnøkler: string[];
	/** Antall oppgaver som deler reservasjonen, når det bare er én reservasjon. */
	antallOppgaver?: number;
	lukk: () => void;
	onOpphevet?: () => void;
}

export const opphevReservasjonerTekst = (antallReservasjoner: number, antallOppgaver?: number) => {
	if (antallReservasjoner > 1) {
		return `Er du sikker på at du vil oppheve ${antallReservasjoner} reservasjoner?`;
	}
	if (antallOppgaver && antallOppgaver > 1) {
		return `Er du sikker på at du vil oppheve reservasjonen av ${antallOppgaver} oppgaver?`;
	}
	return 'Er du sikker på at du vil oppheve reservasjonen?';
};

const OpphevReservasjonDialog = ({ reservasjonsnøkler, antallOppgaver, lukk, onOpphevet }: Props) => {
	const { opphev, isPending, isError } = useOpphevReservasjoner(onOpphevet);

	return (
		<Dialog open onOpenChange={(åpen) => !åpen && lukk()}>
			<Dialog.Popup width="small">
				<Dialog.Header>
					<Dialog.Title>Legge oppgaven tilbake i felles kø?</Dialog.Title>
				</Dialog.Header>
				<Dialog.Body>
					<VStack gap="space-8">
						<BodyShort>{opphevReservasjonerTekst(reservasjonsnøkler.length, antallOppgaver)}</BodyShort>
						{isError && <InlineMessage status="error">Kunne ikke oppheve reservasjonen. Prøv igjen.</InlineMessage>}
					</VStack>
				</Dialog.Body>
				<Dialog.Footer>
					<Button loading={isPending} onClick={() => opphev(reservasjonsnøkler, { onSuccess: lukk })}>
						Opphev reservasjon
					</Button>
					<Dialog.CloseTrigger>
						<Button variant="secondary">Avbryt</Button>
					</Dialog.CloseTrigger>
				</Dialog.Footer>
			</Dialog.Popup>
		</Dialog>
	);
};

export default OpphevReservasjonDialog;
