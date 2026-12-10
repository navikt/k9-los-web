import { HastesakIkon } from 'sharedComponents/HastesakIkon';
import KopierbarVerdi, { Kopieringsområde } from 'sharedComponents/KopierbarVerdi';
import { ChevronRightIcon } from '@navikt/aksel-icons';
import { Detail, InlineMessage, Table } from '@navikt/ds-react';
import type { OppgaveIKoDto, OppgaverIKoDto, OppgaveSammendragDto } from 'api/generated/los.schemas';
import { type KeyboardEvent, type ReactElement, type ReactNode, useState } from 'react';
import { idKolonneTittel } from 'saksbehandler/tabellvisning';
import { dateFormat, dateTimeSecondsFormat } from 'utils/dateUtils';
import OppgaveMeny from './OppgaveMeny';
import styles from './oppgaveTabell.module.css';

type Props = (
	| { oppgaver: OppgaveSammendragDto[]; oppgaverIKø?: never }
	| { oppgaver?: never; oppgaverIKø: OppgaverIKoDto }
) & {
	visHandlinger?: boolean;
	visBehandlingsstatus?: boolean;
	onVelgOppgave?: (oppgave: OppgaveSammendragDto) => void;
};

const Verdi = ({
	kopierbar,
	copyText,
	title,
	children,
}: {
	kopierbar: boolean;
	copyText: string;
	title: string;
	children: ReactNode;
}) =>
	kopierbar ? (
		<KopierbarVerdi copyText={copyText} title={title}>
			{children}
		</KopierbarVerdi>
	) : (
		children
	);
const Celle = ({ kopierbar, children }: { kopierbar: boolean; children: ReactElement<{ className?: string }> }) =>
	kopierbar ? <Kopieringsområde>{children}</Kopieringsområde> : children;

const Sorteringscelle = ({ verdi }: { verdi: string | null | undefined }) => {
	const isoDato = verdi?.match(/^\d{4}-\d{2}-\d{2}($|[T ]\d{2}:\d{2})/);
	if (!verdi || !isoDato || Number.isNaN(Date.parse(verdi))) {
		return <Table.DataCell>{verdi}</Table.DataCell>;
	}
	return (
		<Table.DataCell title={isoDato[1] ? dateTimeSecondsFormat(verdi) : undefined}>{dateFormat(verdi)}</Table.DataCell>
	);
};

const OppgaveTabell = ({
	oppgaver,
	oppgaverIKø,
	visHandlinger = false,
	visBehandlingsstatus = false,
	onVelgOppgave,
}: Props) => {
	const rader: OppgaveIKoDto[] = oppgaverIKø ? oppgaverIKø.oppgaver : oppgaver.map((oppgave) => ({ oppgave }));
	const sammendrag = rader.map(({ oppgave }) => oppgave);
	const visHastesak = sammendrag.some((oppgave) => oppgave.hastesak);
	const sorteringskolonne = oppgaverIKø?.sorteringskolonne;
	const [feilmelding, setFeilmelding] = useState<string>();
	const klikkbarRad = !!onVelgOppgave;
	const kopierbar = !klikkbarRad;

	return (
		<>
			{rader.length > 0 && (
				<Table>
					<Table.Header>
						<Table.Row>
							{visHastesak && (
								<Table.HeaderCell scope="col">
									<span className="sr-only">Hastesak</span>
								</Table.HeaderCell>
							)}
							<Table.HeaderCell scope="col">Søker</Table.HeaderCell>
							<Table.HeaderCell scope="col">{idKolonneTittel(sammendrag)}</Table.HeaderCell>
							<Table.HeaderCell scope="col">Behandlingstype</Table.HeaderCell>
							<Table.HeaderCell scope="col">{sorteringskolonne?.navn ?? 'Oppgave opprettet'}</Table.HeaderCell>
							{visBehandlingsstatus && <Table.HeaderCell scope="col">Behandlingsstatus</Table.HeaderCell>}
							{visHandlinger && (
								<Table.HeaderCell scope="col" align="right" className={styles.handlingskolonne}></Table.HeaderCell>
							)}
							{klikkbarRad && (
								<Table.HeaderCell scope="col">
									<span className="sr-only">Åpne oppgave</span>
								</Table.HeaderCell>
							)}
						</Table.Row>
					</Table.Header>
					<Table.Body>
						{rader.map(({ oppgave, sorteringsverdi }) => {
							const id = oppgave.saksnummer || oppgave.journalpostId;
							const idNavn = oppgave.saksnummer ? 'saksnummer' : 'journalpost-id';
							const radProps = klikkbarRad
								? {
										className: `cursor-pointer ${styles.klikkbarRad}`,
										tabIndex: 0,
										onClick: () => onVelgOppgave?.(oppgave),
										onKeyDown: (event: KeyboardEvent) => {
											if (event.key === 'Enter' || event.key === ' ') {
												event.preventDefault();
												onVelgOppgave?.(oppgave);
											}
										},
									}
								: {};
							return (
								<Table.Row
									key={`${oppgave.oppgaveNøkkel.områdeEksternId}|${oppgave.oppgaveNøkkel.oppgaveTypeEksternId}|${oppgave.oppgaveNøkkel.oppgaveEksternId}`}
									{...radProps}
								>
									{visHastesak && <Table.DataCell>{oppgave.hastesak && <HastesakIkon />}</Table.DataCell>}
									<Celle kopierbar={kopierbar}>
										<Table.DataCell>
											{oppgave.person?.navn}
											{oppgave.person?.fnr && (
												<>
													<br />
													<Verdi kopierbar={kopierbar} copyText={oppgave.person.fnr} title="Kopier fødselsnummer">
														<Detail>{oppgave.person.fnr}</Detail>
													</Verdi>
												</>
											)}
										</Table.DataCell>
									</Celle>
									<Celle kopierbar={kopierbar}>
										<Table.DataCell>
											<Verdi kopierbar={kopierbar} copyText={id} title={`Kopier ${idNavn}`}>
												{id}
												{oppgave.fagsakÅr && ` (${oppgave.fagsakÅr})`}
											</Verdi>
											{oppgave.oppgavestatus.kode !== 'AAPEN' && (
												<>
													<br />
													<Detail>{oppgave.oppgavestatus.navn}</Detail>
												</>
											)}
										</Table.DataCell>
									</Celle>
									<Table.DataCell>
										{oppgave.behandlingstype?.navn}
										{oppgave.ytelse?.navn && (
											<>
												<br />
												<Detail>{oppgave.ytelse.navn}</Detail>
											</>
										)}
									</Table.DataCell>
									{sorteringskolonne ? (
										<Sorteringscelle verdi={sorteringsverdi} />
									) : (
										<Table.DataCell>
											{oppgave.opprettetTidspunkt && dateFormat(oppgave.opprettetTidspunkt)}
										</Table.DataCell>
									)}
									{visBehandlingsstatus && <Table.DataCell>{oppgave.behandlingsstatus?.navn}</Table.DataCell>}
									{visHandlinger && (
										<Table.DataCell align="right">
											<OppgaveMeny oppgave={oppgave} visFeil={setFeilmelding} />
										</Table.DataCell>
									)}
									{klikkbarRad && (
										<Table.DataCell className={styles.chevronCelle}>
											<ChevronRightIcon aria-hidden fontSize="1.25rem" className={styles.chevron} />
										</Table.DataCell>
									)}
								</Table.Row>
							);
						})}
					</Table.Body>
				</Table>
			)}
			{feilmelding && (
				<InlineMessage status="error" role="alert">
					{feilmelding}
				</InlineMessage>
			)}
		</>
	);
};

export default OppgaveTabell;
