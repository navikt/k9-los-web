import AppContext from 'app/AppContext';
import { OppgavefilterKode } from 'filter/filterTsTypes';
import { useContext, useMemo } from 'react';

export function useFeltdefinisjonerForPersonbeskyttelse(harKode6Tilgang: boolean) {
	const { felter } = useContext(AppContext);

	return useMemo(() => {
		const tillatteKoder = harKode6Tilgang ? ['KODE6'] : ['KODE7', 'EGEN_ANSATT'];
		return {
			felter: felter.map((felt) => {
				if (felt.kode !== OppgavefilterKode.Personbeskyttelse) return felt;
				return {
					...felt,
					verdiforklaringer: felt.verdiforklaringer?.filter(({ verdi }) => tillatteKoder.includes(verdi)) ?? [],
				};
			}),
		};
	}, [felter, harKode6Tilgang]);
}
