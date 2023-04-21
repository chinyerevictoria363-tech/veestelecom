import {
	DATA_TRANSACTIONS_STAT,
	FIND_TRANSACTIONS_STAT,
	LOGOUT,
	TRANSACTIONS_STAT,
	WALLET_PROVIDER_STAT,
} from "../Actions/ActionTypes";

let init2 = {
	data: [],
	transactions: null,
	finder: null,
	findLoad: false,
	dataFinder: null,
};

export const ProviderStateReducer = (state = init2, action) => {
	let { type, payload } = action;
	let data = payload?.data ? payload?.data : payload;

	switch (type) {
		case WALLET_PROVIDER_STAT:
			return {
				...state,
				data,
			};
		case TRANSACTIONS_STAT:
			return {
				...state,
				transactions: data,
			};
		case DATA_TRANSACTIONS_STAT:
			return {
				...state,
				dataFinder: data,
			};
		case FIND_TRANSACTIONS_STAT:
			return {
				...state,
				finder: data,
				findLoad: true,
			};
		case LOGOUT:
			return init2;
		default:
			return state;
	}
};
