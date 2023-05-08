import {
	ADD_FAQS,
	ADD_FAQS_FAIL,
	ADD_MANUAL_BANKS,
	ADD_MANUAL_BANKS_FAIL,
	DATA_TRANSACTIONS_STAT,
	DELETE_FAQS,
	DELETE_MANUAL_BANKS,
	FIND_TRANSACTIONS_STAT,
	GET_FAQS,
	GET_MANUAL_BANKS,
	LOGOUT,
	TRANSACTIONS_STAT,
	UPDATE_FAQS,
	WALLET_PROVIDER_STAT,
} from "../Actions/ActionTypes";
import { DeleteData, EditData } from "./AuthReducer";

let init2 = {
	data: [],
	transactions: null,
	finder: null,
	findLoad: false,
	dataFinder: null,
	banks: [],
	isAdded: false,
	isDeleted: false,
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
		case GET_MANUAL_BANKS:
			return { ...state, banks: data };
		case ADD_MANUAL_BANKS:
			return { ...state, banks: [data, ...state.banks], isAdded: true };
		case DELETE_MANUAL_BANKS:
			return {
				...state,
				banks: DeleteData(state.banks, data),
				isDeleted: true,
			};
		case ADD_MANUAL_BANKS_FAIL:
			return { ...state, isAdded: false, isDeleted: false };
		case LOGOUT:
			return init2;
		default:
			return state;
	}
};

let init = {
	data: [],
	isAdded: false,
	isDeleted: false,
};

export const FaqsReducer = (state = init, action) => {
	let { type, payload } = action;
	let data = payload?.data ? payload?.data : payload;

	switch (type) {
		case GET_FAQS:
			return { ...state, data };
		case ADD_FAQS:
			return { ...state, data: [data, ...state.data], isAdded: true };
		case DELETE_FAQS:
			return {
				...state,
				data: DeleteData(state.data, data),
				isDeleted: true,
			};
		case UPDATE_FAQS:
			return {
				...state,
				data: EditData(state.data, data),
				isAdded: true,
			};
		case ADD_FAQS_FAIL:
			return { ...state, isAdded: false, isDeleted: false };
		case LOGOUT:
			return init2;
		default:
			return state;
	}
};