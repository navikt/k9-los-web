import { ArrowsCirclepathIcon } from '@navikt/aksel-icons';
import { Alert, Button, Label, Skeleton } from '@navikt/ds-react';
import { useHentAntallOppgaver, useValiderOppgaveQuery } from 'api/queries/oppgaveQueries';
import AppContext from 'app/AppContext';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FilterContext } from './FilterContext';
import { fjernNodeIdFraQuery, type WithNodeId } from './filterFrontendTypes';
import type { OppgaveQuery } from './filterTsTypes';
import styles from './KøKriterieEditorProvider.module.css';
import OppgaveQueryModel from './OppgaveQueryModel';
import { applyFunctions, type QueryFunction } from './queryUtils';
import EnkelSortering from './sortering/EnkelSortering';
import { sorteringsvalgPerOmråde } from './sortering/sorteringUtils';

interface OwnProps {
	lagre: (oppgaveQuery: OppgaveQuery) => void;
	avbryt: () => void;
	initialQuery?: OppgaveQuery;
	visSortering?: boolean;
	hovedknappTekst: string;
	children: React.ReactNode;
}

const KøKriterieEditorProvider = ({
	initialQuery,
	lagre,
	avbryt,
	visSortering,
	hovedknappTekst,
	children,
}: OwnProps) => {
	const [queryErrorMessage, setQueryErrorMessage] = useState(null);
	const [queryErrors, setQueryErrors] = useState<WithNodeId<{ _nodeId: string; felt: string; message: string }>[]>([]);
	const [shouldRevalidate, setShouldRevalidate] = useState(false);
	const [oppgaveQuery, setOppgaveQuery] = useState(
		initialQuery
			? new OppgaveQueryModel(initialQuery).toIdentifiedQuery()
			: new OppgaveQueryModel().toIdentifiedQuery(),
	);
	const [antallOppgaver, setAntallOppgaver] = useState<number>();

	const { isPending: validerIsPending, mutate: validerMutate } = useValiderOppgaveQuery();

	const { mutate: hentAntallMutate, isPending: hentAntallIsPending } = useHentAntallOppgaver();

	useEffect(() => {
		if (oppgaveQuery && shouldRevalidate) {
			const model = new OppgaveQueryModel(oppgaveQuery);
			const errors = model.validate().getErrors();
			if (errors.length === 0) {
				setShouldRevalidate(false);
			}
			setQueryErrors(errors);
		}
	}, [oppgaveQuery, shouldRevalidate]);

	// Funksjonell oppdatering gjør at callbacken ikke trenger å lukke over oppgaveQuery.
	// Dermed er identiteten stabil, og konsumenter kan trygt ha updateQuery i sine dependencies.
	const updateQuery = useCallback((operations: Array<QueryFunction>) => {
		setOppgaveQuery((forrigeQuery) => applyFunctions(forrigeQuery, operations));
	}, []);

	const { felter } = React.useContext(AppContext);

	const validerQuery = (feilmelding: string, onSuccess: () => void) => {
		validerMutate(fjernNodeIdFraQuery(oppgaveQuery), {
			onSuccess: (valideringOK) => {
				const model = new OppgaveQueryModel(oppgaveQuery);
				model.validate();
				const errors = model.getErrors();

				if (valideringOK && errors.length === 0) {
					setQueryErrorMessage(null);
					setQueryErrors([]);
					onSuccess();
				} else {
					setAntallOppgaver(undefined);
					setShouldRevalidate(true);
					setQueryErrors(errors);
					setQueryErrorMessage(feilmelding);
				}
			},
			onError: () => {
				setAntallOppgaver(undefined);
				setShouldRevalidate(true);
				setQueryErrorMessage(feilmelding);
			},
		});
	};

	const hentAntall = () => {
		validerQuery('Kriteriene er ikke gyldige. Kan ikke hente antall oppgaver.', () => {
			hentAntallMutate(fjernNodeIdFraQuery(oppgaveQuery), {
				onSuccess: (respons) => {
					if (respons !== undefined) {
						setAntallOppgaver(respons);
					}
				},
				onError: () => {
					setQueryErrorMessage('Noe gikk galt ved henting av antall oppgaver. Prøv igjen senere.');
				},
			});
		});
	};

	const validerOgLagre = () => {
		validerQuery('Kriteriene er ikke gyldige. Kriterier for kø kan ikke lagres.', () => {
			lagre(fjernNodeIdFraQuery(oppgaveQuery));
		});
	};

	const filterContextValues = useMemo(
		() => ({
			oppgaveQuery,
			updateQuery,
			errors: queryErrors,
		}),
		[oppgaveQuery, queryErrors, updateQuery],
	);

	if (felter.length === 0) {
		return null;
	}

	return (
		<FilterContext.Provider value={filterContextValues}>
			<div className="mt-3 p-4 rounded-lg flex flex-col flex-grow">
				{children}
				<div className="mt-auto">
					<div className="bg-ax-bg-neutral-soft rounded flex gap-8 p-5 mt-8">
						{visSortering && (
							<div className="w-6/12">
								<EnkelSortering alternativer={sorteringsvalgPerOmråde.K9} />
							</div>
						)}
						<div className="flex flex-col">
							<Label size="small">
								Antall oppgaver:{' '}
								{validerIsPending || hentAntallIsPending ? <Skeleton className="inline-block w-12" /> : antallOppgaver}
							</Label>
							<Button
								variant="tertiary"
								icon={<ArrowsCirclepathIcon aria-hidden />}
								size="small"
								onClick={hentAntall}
								loading={validerIsPending || hentAntallIsPending}
								disabled={validerIsPending || hentAntallIsPending}
							>
								Oppdater antall
							</Button>
						</div>
					</div>
					{queryErrorMessage && (
						<Alert variant="error" className="my-4">
							{queryErrorMessage}
						</Alert>
					)}
					<div className={styles.filterButtonGroup}>
						<div className="ml-auto">
							<Button className="mr-2" variant="secondary" onClick={avbryt} disabled={validerIsPending}>
								Avbryt
							</Button>
							<Button onClick={validerOgLagre} loading={validerIsPending} disabled={validerIsPending}>
								{hovedknappTekst}
							</Button>
						</div>
					</div>
				</div>
			</div>
		</FilterContext.Provider>
	);
};

export default KøKriterieEditorProvider;
