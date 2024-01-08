export const Paginator = async (model, find, option) => {
	let options = {
		...option,
		page: option?.page || 0,
		limit: option?.limit || 20,
		// allowDiskUse: true,
		pagination: option?.pagination === "not" ? false : true,
	};

	let result = await model.paginate(find, options);

	let paginate = {
		nextPage: result?.nextPage,
		prevPage: result?.prevPage,
		limit: result?.limit,
		page: result?.page,
		next: result?.hasNextPage,
		prev: result?.hasPrevPage,
		total: result?.totalDocs,
		result: result?.docs?.length,
	};

	return {
		data: result?.docs,
		paginate,
	};
};
