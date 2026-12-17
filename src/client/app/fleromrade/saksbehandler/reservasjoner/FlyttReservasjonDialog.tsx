import {
	BodyShort,
	Button,
	DatePicker,
	Dialog,
	InlineMessage,
	Skeleton,
	TextField,
	UNSAFE_Combobox,
	useDatepicker,
	VStack,
} from '@navikt/ds-react';
import type { ReservasjonsinfoDto } from 'api/generated/los.schemas';
import dayjs from 'dayjs';
import { useEndreReservasjoner, useSaksbehandlereForReservasjon } from 'fleromrade/api/saksbehandlerQueries';
import { type SubmitEvent, useId, useState } from 'react';

interface Props {
	reservasjon: ReservasjonsinfoDto;
	/** Antall oppgaver som deler reservasjonen. */
	antallOppgaver?: number;
	lukk: () => void;
	onEndret?: () => void;
}

export const antallOppgaverTekst = (antallOppgaver?: number) =>
	antallOppgaver && antallOppgaver > 1 ? `Reservasjonen gjelder ${antallOppgaver} oppgaver.` : null;

interface Feil {
	saksbehandler?: string;
	dato?: string;
	begrunnelse?: string;
}

const FlyttReservasjonDialog = ({ reservasjon, antallOppgaver, lukk, onEndret }: Props) => {
	const { data: saksbehandlere, isPending: henterSaksbehandlere, isError } = useSaksbehandlereForReservasjon();
	const { endre, isPending: lagrer, isError: lagringFeilet } = useEndreReservasjoner(onEndret);
	const oppgaveantallTekst = antallOppgaverTekst(antallOppgaver);
	const [brukerIdent, setBrukerIdent] = useState(reservasjon.reservertAvIdent ?? '');
	const [reserverTil, setReserverTil] = useState<Date | undefined>(dayjs(reservasjon.reservertTil).toDate());
	const [kommentar, setKommentar] = useState(reservasjon.kommentar ?? '');
	const [feil, setFeil] = useState<Feil>({});
	const skjemaId = useId();

	const { datepickerProps, inputProps } = useDatepicker({
		fromDate: new Date(),
		defaultSelected: reserverTil,
		onDateChange: setReserverTil,
	});

	const valg = (saksbehandlere ?? [])
		.map((saksbehandler) => ({ value: saksbehandler.brukerIdent, label: saksbehandler.navn }))
		.toSorted((a, b) => a.label.localeCompare(b.label));

	const onSubmit = (event: SubmitEvent<HTMLFormElement>) => {
		event.preventDefault();
		const nyeFeil: Feil = {
			saksbehandler: brukerIdent ? undefined : 'Velg en saksbehandler',
			dato: reserverTil ? undefined : 'Velg en gyldig dato fra og med i dag',
			begrunnelse:
				kommentar.trim().length < 3 || kommentar.length > 1500
					? 'Kommentaren må være mellom 3 og 1500 tegn'
					: undefined,
		};
		setFeil(nyeFeil);
		if (Object.values(nyeFeil).some(Boolean)) {
			return;
		}
		endre(
			[
				{
					reservasjonsnøkkel: reservasjon.reservasjonsnøkkel,
					brukerIdent,
					begrunnelse: kommentar.trim(),
					reserverTil: dayjs(reserverTil).format('YYYY-MM-DD'),
				},
			],
			{ onSuccess: lukk },
		);
	};

	return (
		<Dialog open onOpenChange={(åpen) => !åpen && lukk()}>
			<Dialog.Popup width="medium">
				<Dialog.Header>
					<Dialog.Title>Endre reservasjon</Dialog.Title>
				</Dialog.Header>
				<Dialog.Body>
					<form id={skjemaId} onSubmit={onSubmit}>
						<VStack gap="space-24">
							{oppgaveantallTekst && <BodyShort>{oppgaveantallTekst}</BodyShort>}
							{henterSaksbehandlere && <Skeleton height={80} />}
							{isError && <InlineMessage status="error">Kunne ikke hente saksbehandlere</InlineMessage>}
							{saksbehandlere && (
								<UNSAFE_Combobox
									label="Saksbehandler"
									options={valg}
									selectedOptions={valg.filter((v) => v.value === brukerIdent)}
									onToggleSelected={(verdi, valgt) => setBrukerIdent(valgt ? verdi : '')}
									shouldAutocomplete
									error={feil.saksbehandler}
								/>
							)}
							<DatePicker {...datepickerProps}>
								<DatePicker.Input {...inputProps} label="Reservert til og med" error={feil.dato} />
							</DatePicker>
							<TextField
								label="Kommentar"
								value={kommentar}
								onChange={(event) => setKommentar(event.target.value)}
								error={feil.begrunnelse}
							/>
							{lagringFeilet && (
								<InlineMessage status="error">Kunne ikke endre reservasjonen. Prøv igjen.</InlineMessage>
							)}
						</VStack>
					</form>
				</Dialog.Body>
				<Dialog.Footer>
					<Button type="submit" form={skjemaId} loading={lagrer}>
						Lagre
					</Button>
					<Dialog.CloseTrigger>
						<Button type="button" variant="secondary">
							Avbryt
						</Button>
					</Dialog.CloseTrigger>
				</Dialog.Footer>
			</Dialog.Popup>
		</Dialog>
	);
};

export default FlyttReservasjonDialog;
