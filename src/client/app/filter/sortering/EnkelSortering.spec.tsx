import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FilterContext } from 'filter/FilterContext';
import OppgaveQueryModel from 'filter/OppgaveQueryModel';
import { applyFunctions, type QueryFunction } from 'filter/queryUtils';
import { describe, expect, it, vi } from 'vitest';
import EnkelSortering from './EnkelSortering';
import { type Sorteringsvalg, sorteringsvalgPerOmråde } from './sorteringUtils';

describe('EnkelSortering', () => {
	const velgSortering = async (alternativer: readonly Sorteringsvalg[], visningstekst: string) => {
		const user = userEvent.setup();
		const oppgaveQuery = new OppgaveQueryModel().toIdentifiedQuery();
		const updateQuery = vi.fn<(operations: QueryFunction[]) => void>();
		render(
			<FilterContext.Provider value={{ oppgaveQuery, updateQuery, errors: [] }}>
				<EnkelSortering alternativer={alternativer} />
			</FilterContext.Provider>,
		);
		const sortering = screen.getByRole('combobox', { name: 'Sortering:' });
		await user.selectOptions(sortering, within(sortering).getByRole('option', { name: visningstekst }));
		expect(updateQuery).toHaveBeenCalledOnce();
		return applyFunctions(oppgaveQuery, updateQuery.mock.calls[0][0]).order;
	};

	it('beholder null som feltområde for et fellesfelt', async () => {
		const select: Sorteringsvalg['select'] = { område: null, kode: 'oppgavestatus', økende: true };
		const visningstekst = 'Oppgavestatus: stigende';
		const order = await velgSortering([{ visningstekst, select }], visningstekst);
		expect(order).toEqual([expect.objectContaining({ type: 'enkel', ...select })]);
	});

	it.each([
		['Mottatt dato: eldste til nyeste', true],
		['Mottatt dato: nyeste til eldste', false],
	])('setter feltområdet til UNG for «%s»', async (visningstekst, økende) => {
		const order = await velgSortering(sorteringsvalgPerOmråde.UNGDOMSPROGRAMYTELSEN, visningstekst);
		const sortering = screen.getByRole('combobox', { name: 'Sortering:' });
		expect(
			within(sortering)
				.getAllByRole('option')
				.map((valg) => valg.textContent),
		).toEqual([
			'Mottatt dato: eldste til nyeste',
			'Mottatt dato: nyeste til eldste',
			'Tidspunkt første gang hos beslutter: eldste til nyeste',
			'Tidspunkt første gang hos beslutter: nyeste til eldste',
		]);
		expect(order).toEqual([
			expect.objectContaining({ type: 'enkel', område: 'UNGDOMSPROGRAMYTELSEN', kode: 'mottattDato', økende }),
		]);
	});
});
