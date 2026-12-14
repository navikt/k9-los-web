import ModalButton from 'sharedComponents/ModalButton';
import VerticalSpacer from 'sharedComponents/VerticalSpacer';
import { ArrowUndoIcon, PencilIcon } from '@navikt/aksel-icons';
import {
	BodyShort,
	Button,
	Checkbox,
	ErrorMessage,
	Heading,
	Loader,
	Search,
	type SortState,
	Table,
} from '@navikt/ds-react';
import type { OppgaveSammendragDto, ReservasjonsinfoDto } from 'api/generated/los.schemas';
import { useAvdelingslederReservasjoner } from 'fleromrade/api/avdelingslederQueries';
import ReservasjonerBolkButtons from 'fleromrade/avdelingsleder/reservasjoner/components/ReservasjonerBolkButtons';
import { useOmråde } from 'fleromrade/OmrådeContext';
import type { Område } from 'fleromrade/områder';
import _ from 'lodash';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getDateAndTime } from 'utils/dateUtils';
import styles from './AvdelingslederReservasjonerTabell.module.css';
import FlyttReservasjonerModal from './FlyttReservasjonerModal';
import OpphevReservasjonerModal from './OpphevReservasjonerModal';

// Én rad per reservert oppgave. Oppgaver som deler reservasjon, deler også reservasjonsnøkkel.
type ReservertOppgave = { reservasjon: ReservasjonsinfoDto; oppgave: OppgaveSammendragDto };

type ReservasjonTableData = {
	reservasjon: ReservasjonsinfoDto;
	nøkkel: string;
	id: string;
	navn: string;
	ytelse: string;
	type: string;
	reservertTil: string;
};

// Snevrer inn typesettingen av vanlig SortState, slik at kun felter som finnes i tabellen kan sorteres på
type ReservasjonTableDataSortState = SortState & { orderBy: keyof ReservasjonTableData };
const erReservasjonSortKey = (sortKey: string): sortKey is keyof ReservasjonTableData =>
	['id', 'navn', 'ytelse', 'type', 'reservertTil'].includes(sortKey);

/** Aktivitetspenger og ungdomsprogramytelsen har ikke journalpost-id på oppgavene. */
const søkebeskrivelse: Record<Område, string> = {
	K9: 'Du kan søke på navn, saksnummer eller journalpost-id',
	AKTIVITETSPENGER: 'Du kan søke på navn eller saksnummer',
	UNGDOMSPROGRAMYTELSEN: 'Du kan søke på navn eller saksnummer',
};

const comparator = (a: ReservasjonTableData, b: ReservasjonTableData, orderBy: keyof ReservasjonTableData) => {
	switch (orderBy) {
		case 'reservasjon':
			// Brukes ikke til sortering
			return 0;
		case 'reservertTil':
			// Kan ikke bruke DD.MM.YYYY til å sortere på, må bruke YYYY-MM-DD
			return a.reservasjon.reservertTil.localeCompare(b.reservasjon.reservertTil);
		default:
			return a[orderBy].localeCompare(b[orderBy]);
	}
};

const sorter = (reservasjonerListe: ReservasjonTableData[], newSort: ReservasjonTableDataSortState) =>
	reservasjonerListe?.sort((a, b) => {
		if (newSort) {
			return newSort.direction === 'ascending' ? comparator(b, a, newSort.orderBy) : comparator(a, b, newSort.orderBy);
		}
		return 1;
	});

// Ren avbildning uten avhengigheter til komponent-state, derfor definert på modulnivå.
const mapTilTableData = ({ reservasjon, oppgave }: ReservertOppgave): ReservasjonTableData => ({
	reservasjon,
	nøkkel: JSON.stringify(oppgave.oppgaveNøkkel),
	navn: reservasjon.reservertAvNavn || reservasjon.reservertAvEpost,
	id: oppgave.saksnummer || oppgave.journalpostId || '',
	ytelse: oppgave.ytelse?.navn ?? '',
	type: oppgave.behandlingstype?.navn ?? '',
	reservertTil: getDateAndTime(reservasjon.reservertTil).date,
});

const AvdelingslederReservasjonerTabell = () => {
	const { område } = useOmråde();
	const [reservasjonerSomSkalVises, setReservasjonerSomSkalVises] = useState<ReservasjonTableData[]>([]);
	const [finnesSokResultat, setFinnesSokResultat] = useState(true);
	const [valgteReservasjoner, setValgteReservasjoner] = useState<{ reservasjonsnøkkel: string; begrunnelse: string }[]>(
		[],
	);
	const [sort, setSort] = useState<ReservasjonTableDataSortState>({ orderBy: 'navn', direction: 'ascending' });

	const handleSort = (sortKey: string) => {
		if (!erReservasjonSortKey(sortKey)) return;

		const newSort: ReservasjonTableDataSortState =
			sort && sortKey === sort.orderBy && sort.direction === 'descending'
				? undefined
				: {
						orderBy: sortKey,
						direction: sort && sortKey === sort.orderBy && sort.direction === 'ascending' ? 'descending' : 'ascending',
					};
		setSort(newSort);
		setReservasjonerSomSkalVises(sorter(reservasjonerSomSkalVises, newSort));
	};

	const {
		data,
		isLoading: isLoadingReservasjoner,
		isSuccess: isSuccessReservasjoner,
		isError: isErrorReservasjoner,
	} = useAvdelingslederReservasjoner();

	const reservasjoner = useMemo(
		() =>
			data?.flatMap(({ reservasjon, oppgaver }) =>
				oppgaver.map((oppgave): ReservertOppgave => ({ reservasjon, oppgave })),
			),
		[data],
	);

	// Områder med én implisitt ytelse (f.eks. Aktivitetspenger) sender ytelse som null. Da er kolonnen overflødig.
	// Sjekker alle oppgaver, ikke bare søketreffene, så kolonnen ikke hopper inn og ut under søk.
	const visYtelse = reservasjoner?.some(({ oppgave }) => oppgave.ytelse != null) ?? false;

	// Holder gjeldende sortering tilgjengelig for effekten under uten at den abonnerer på den.
	// handleSort sorterer allerede om umiddelbart ved brukerens klikk; hadde sort ligget i
	// dependencies ville effekten i tillegg nullstilt avkryssede reservasjoner ved hver sortering.
	const sortRef = useRef(sort);
	useEffect(() => {
		sortRef.current = sort;
	}, [sort]);

	// Kjører når data lastes på nytt: mapper om, sorterer med gjeldende sortering, og
	// nullstiller valgte rader siden radene kan ha endret seg.
	useEffect(() => {
		if (reservasjoner) {
			setReservasjonerSomSkalVises(sorter(reservasjoner.map(mapTilTableData), sortRef.current));
			setValgteReservasjoner([]);
		}
	}, [reservasjoner]);

	const sokEtterReservasjon = useCallback(
		(value: string) => {
			// Søkefeltet vises også mens data lastes, så reservasjoner kan være undefined her.
			if (!reservasjoner) {
				return;
			}
			const sokVerdi = value.toLowerCase();
			const reservasjonerMedMatch = reservasjoner.filter(
				({ reservasjon, oppgave }) =>
					// reservertAvNavn kan mangle i praksis, jf. fallback til epost i mapTilTableData.
					reservasjon.reservertAvNavn?.toLowerCase()?.includes(sokVerdi) ||
					oppgave.saksnummer?.toLowerCase()?.includes(sokVerdi) ||
					oppgave.journalpostId?.toLowerCase()?.includes(sokVerdi),
			);
			if (reservasjonerMedMatch.length > 0) {
				setFinnesSokResultat(true);
				setReservasjonerSomSkalVises(reservasjonerMedMatch.map(mapTilTableData));
			} else {
				setFinnesSokResultat(false);
			}
		},
		[reservasjoner],
	);

	// useMemo, ikke useCallback: her er det selve debounce-instansen vi vil memoisere.
	// useCallback ga også stabil identitet, men opprettet en ny instans ved hver render
	// som umiddelbart ble forkastet.
	const debounceFn = useMemo(() => _.debounce(sokEtterReservasjon, 300), [sokEtterReservasjon]);

	// Avbryt ventende søk når komponenten unmountes eller instansen byttes ut, slik at
	// vi ikke oppdaterer state etter unmount.
	useEffect(() => () => debounceFn.cancel(), [debounceFn]);

	if (isErrorReservasjoner) {
		return <ErrorMessage>Noe gikk galt ved henting av reservasjoner</ErrorMessage>;
	}

	return (
		<>
			<div className={styles.titelContainer}>
				<div className="flex flex-col justify-between">
					<Heading size="small">
						Alle reservasjoner
						{reservasjoner?.length > 0 && isSuccessReservasjoner && ` (${reservasjoner.length} stk)`}
					</Heading>
					{/* Hvis mer enn 5 kan det være kjekt å ha knappene på toppen i tillegg til i bunn */}
					{reservasjoner?.length > 5 && valgteReservasjoner.length > 0 && (
						<ReservasjonerBolkButtons valgteReservasjoner={valgteReservasjoner} />
					)}
				</div>
				<div>
					<Search
						variant="simple"
						onChange={debounceFn}
						label="Søk på reservasjon"
						hideLabel={false}
						description={søkebeskrivelse[område]}
					/>
				</div>
			</div>
			<VerticalSpacer sixteenPx />
			{isLoadingReservasjoner && <Loader size="2xlarge" className={styles.spinner} />}
			{reservasjoner?.length > 0 && isSuccessReservasjoner && !finnesSokResultat && (
				<>
					<VerticalSpacer eightPx />
					<BodyShort size="small">Ingen reservasjoner som matcher søk.</BodyShort>
					<VerticalSpacer eightPx />
				</>
			)}
			{reservasjoner?.length === 0 && isSuccessReservasjoner && (
				<>
					<VerticalSpacer eightPx />
					<BodyShort size="small">Ingen reservasjoner funnet</BodyShort>
					<VerticalSpacer eightPx />
				</>
			)}
			{reservasjonerSomSkalVises?.length > 0 && finnesSokResultat && (
				<Table sort={sort} onSortChange={handleSort}>
					<Table.Header>
						<Table.Row>
							<Table.ColumnHeader scope="col">
								<Checkbox
									checked={valgteReservasjoner.length === reservasjonerSomSkalVises.length}
									indeterminate={
										valgteReservasjoner.length > 0 && valgteReservasjoner.length !== reservasjonerSomSkalVises.length
									}
									onChange={() => {
										if (valgteReservasjoner.length > 0) {
											setValgteReservasjoner([]);
										} else {
											setValgteReservasjoner(
												reservasjonerSomSkalVises.map((r) => ({
													reservasjonsnøkkel: r.reservasjon.reservasjonsnøkkel,
													begrunnelse: r.reservasjon.kommentar,
												})),
											);
										}
									}}
									hideLabel
								>
									Velg alle rader
								</Checkbox>
							</Table.ColumnHeader>
							<Table.ColumnHeader scope="col" sortable sortKey="navn">
								Navn
							</Table.ColumnHeader>
							<Table.ColumnHeader scope="col" sortable sortKey="id">
								Id
							</Table.ColumnHeader>
							{visYtelse && (
								<Table.ColumnHeader scope="col" sortable sortKey="ytelse">
									Ytelse
								</Table.ColumnHeader>
							)}
							<Table.ColumnHeader scope="col" sortable sortKey="type">
								Type
							</Table.ColumnHeader>
							<Table.ColumnHeader scope="col" sortable sortKey="reservertTil">
								Reservert til
							</Table.ColumnHeader>
							<Table.ColumnHeader scope="col" />
						</Table.Row>
					</Table.Header>
					<Table.Body>
						{reservasjonerSomSkalVises.map(({ reservasjon, nøkkel, id, navn, ytelse, type, reservertTil }) => (
							<Table.Row key={nøkkel}>
								<Table.DataCell>
									<Checkbox
										hideLabel
										checked={
											valgteReservasjoner.filter(
												({ reservasjonsnøkkel }) => reservasjonsnøkkel === reservasjon.reservasjonsnøkkel,
											).length > 0
										}
										onClick={(event) => {
											if (event.currentTarget.checked) {
												const endret = [...valgteReservasjoner];
												endret.push({
													reservasjonsnøkkel: reservasjon.reservasjonsnøkkel,
													begrunnelse: reservasjon.kommentar,
												});
												setValgteReservasjoner(endret);
											} else {
												setValgteReservasjoner(
													valgteReservasjoner.filter(
														({ reservasjonsnøkkel }) => reservasjonsnøkkel !== reservasjon.reservasjonsnøkkel,
													),
												);
											}
										}}
									>
										Velg reservasjon {id}
									</Checkbox>
								</Table.DataCell>
								<Table.DataCell>{navn}</Table.DataCell>
								<Table.DataCell>{id}</Table.DataCell>
								{visYtelse && <Table.DataCell>{ytelse}</Table.DataCell>}
								<Table.DataCell>{type}</Table.DataCell>
								<Table.DataCell>{reservertTil}</Table.DataCell>
								<Table.DataCell>
									<ModalButton
										renderButton={({ openModal }) => (
											<Button
												size="small"
												variant="tertiary"
												icon={<ArrowUndoIcon />}
												onClick={openModal}
												disabled={valgteReservasjoner.length > 0}
											>
												Legg tilbake i kø
											</Button>
										)}
										renderModal={({ closeModal, open }) => (
											<OpphevReservasjonerModal
												open={open}
												closeModal={closeModal}
												reservasjonsnøkler={[reservasjon.reservasjonsnøkkel]}
											/>
										)}
									/>
									<ModalButton
										renderButton={({ openModal }) => (
											<Button
												size="small"
												variant="tertiary"
												icon={<PencilIcon />}
												onClick={openModal}
												disabled={valgteReservasjoner.length > 0}
											>
												Endre/flytt
											</Button>
										)}
										renderModal={({ closeModal, open }) => (
											<FlyttReservasjonerModal
												open={open}
												closeModal={closeModal}
												reservasjoner={[
													{
														reservasjonsnøkkel: reservasjon.reservasjonsnøkkel,
														begrunnelse: reservasjon.kommentar,
														reserverTil: reservasjon.reservertTil,
														reservertAvIdent: reservasjon.reservertAvIdent,
													},
												]}
											/>
										)}
									/>
								</Table.DataCell>
							</Table.Row>
						))}
					</Table.Body>
				</Table>
			)}
			{valgteReservasjoner.length > 0 && (
				<>
					<VerticalSpacer sixteenPx />
					<ReservasjonerBolkButtons valgteReservasjoner={valgteReservasjoner} />
				</>
			)}
		</>
	);
};

export default AvdelingslederReservasjonerTabell;
