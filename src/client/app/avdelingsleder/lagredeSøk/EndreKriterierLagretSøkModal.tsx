import type { RenderModalProps } from 'sharedComponents/ModalButton';
import { Alert, Heading, Loader, Modal } from '@navikt/ds-react';
import {
	type LagretSøk,
	useEndreLagretSøk,
	useHentLagredeSøkDefaultQuery,
	useNyttLagretSøk,
} from 'api/queries/avdelingslederQueries';
import AppContext from 'app/AppContext';
import { OppgavefilterKode, type OppgaveQuery } from 'filter/filterTsTypes';
import { KøKriterieEditorContent } from 'filter/KøKriterieEditor';
import KøKriterieEditorProvider from 'filter/KøKriterieEditorProvider';
import { useFeltdefinisjonerForPersonbeskyttelse } from 'filter/useFeltdefinisjonerForPersonbeskyttelse';

type EndreKriterierProps = RenderModalProps & {
	tittel: string;
	onNyOpprettet?: (id: number) => void;
} & ({ lagretSøk: LagretSøk; initialQuery?: never } | { initialQuery: OppgaveQuery; lagretSøk?: never });

export function EndreKriterierLagretSøkModal({
	lagretSøk,
	initialQuery,
	tittel,
	open,
	closeModal,
	onNyOpprettet,
}: EndreKriterierProps) {
	const { mutate: endreLagretSøk } = useEndreLagretSøk(closeModal);
	const { mutate: nyttLagretSøk } = useNyttLagretSøk((id) => {
		closeModal();
		onNyOpprettet?.(id);
	});

	const query = lagretSøk?.query ?? initialQuery;
	const { data: defaultQuery, isError } = useHentLagredeSøkDefaultQuery({ enabled: open && !initialQuery });
	const standardQuery = initialQuery ?? defaultQuery;

	// Tilgangen følger standardfilteret fra backend, også når personbeskyttelse er fjernet fra det lagrede søket.
	const harKode6Tilgang = standardQuery?.filtere.some(
		(filter) =>
			filter.type === 'feltverdi' &&
			filter.kode === OppgavefilterKode.Personbeskyttelse &&
			filter.verdi?.includes('KODE6'),
	);
	const overstyrteFeltdefinisjoner = useFeltdefinisjonerForPersonbeskyttelse(harKode6Tilgang);

	return (
		<Modal open={open} onClose={closeModal} aria-label={tittel} width={900} placement="top">
			<Modal.Header>
				<Heading size="medium">{tittel}</Heading>
			</Modal.Header>
			<Modal.Body className="p-2">
				{!standardQuery &&
					(isError ? (
						<Alert variant="error">Kunne ikke hente standardkriteriene. Lukk vinduet og prøv igjen.</Alert>
					) : (
						<Loader title="Henter standardkriterier" />
					))}
				{standardQuery && (
					<AppContext.Provider value={overstyrteFeltdefinisjoner}>
						<KøKriterieEditorProvider
							initialQuery={query}
							lagre={(oppgaveQuery) => {
								if (lagretSøk) {
									endreLagretSøk({ ...lagretSøk, query: oppgaveQuery });
								} else {
									nyttLagretSøk({ tittel: '', query: oppgaveQuery });
								}
							}}
							avbryt={closeModal}
							hovedknappTekst={lagretSøk ? 'Lagre' : 'Opprett'}
						>
							<KøKriterieEditorContent
								paakrevdeKoder={[OppgavefilterKode.Oppgavestatus]}
								readOnlyKoder={harKode6Tilgang ? [OppgavefilterKode.Personbeskyttelse] : []}
							/>
						</KøKriterieEditorProvider>
					</AppContext.Provider>
				)}
			</Modal.Body>
		</Modal>
	);
}
