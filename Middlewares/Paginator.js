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


export const fetchInBatchesWithCursor = async (Model, find={}, populate="", batchSize = 1000,) => {
	const cursor = Model.find(find).populate(populate).cursor();

	let batch = [];
	for (let doc = await cursor.next(); doc != null; doc = await cursor.next()) {
		batch.push(doc);

		if (batch.length === batchSize) {
			// Process the batch here
			console.log(`Processing batch of ${batch.length} documents`);
			batch = []; // Reset the batch
		}
	}

	// Process remaining documents
	if (batch.length > 0) {
		console.log(`Processing final batch of ${batch.length} documents`);
	}

	return batch
};

// fetchInBatchesWithCursor(YourModel);
