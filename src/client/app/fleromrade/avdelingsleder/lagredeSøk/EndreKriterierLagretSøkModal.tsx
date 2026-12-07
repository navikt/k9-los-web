import type { RenderModalProps } from 'sharedComponents/ModalButton';
import { Heading, Modal } from '@navikt/ds-react';
import AppContext from 'app/AppContext';
import { OppgavefilterKode, type OppgaveQuery } from 'filter/filterTsTypes';
import { useFeltdefinisjonerForPersonbeskyttelse } from 'filter/useFeltdefinisjonerForPersonbeskyttelse';
import { type LagretSøk, useEndreLagretSøk, useNyttLagretSøk } from 'fleromrade/api/avdelingslederQueries';
import { useInnloggetBruker } from 'fleromrade/api/innloggetBrukerQueries';
import { KøKriterieEditorContent } from 'fleromrade/filter/KøKriterieEditor';
import KøKriterieEditorProvider from 'fleromrade/filter/KøKriterieEditorProvider';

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

	const { data: bruker } = useInnloggetBruker();
	const harKode6Tilgang = bruker?.tilganger.kode6 === true;
	const overstyrteFeltdefinisjoner = useFeltdefinisjonerForPersonbeskyttelse(harKode6Tilgang);

	return (
		<Modal open={open} onClose={closeModal} aria-label={tittel} width={900} placement="top">
			<Modal.Header>
				<Heading size="medium">{tittel}</Heading>
			</Modal.Header>
			<Modal.Body className="p-2">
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
			</Modal.Body>
		</Modal>
	);
}
