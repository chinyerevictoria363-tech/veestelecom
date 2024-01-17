class APIfeatures {
	constructor(query, queryString, querySort) {
		this.query = query;
		this.queryString = queryString;
		this.querySort = querySort;
	}

	sorting() {
		if (this.queryString.sort) {
			let sort = this.queryString.sort;

			let sortBy = Array.isArray(sort)
				? sort?.join(" ")
				: sort?.split(",").join(" ");

			this.query = this.query.sort(sortBy);
		} else {
			this.query = this.querySort
				? this.query.sort(this.querySort)
				: this.query.sort("name");
		}

		return this;
	}

	paginating() {
		let page = this.queryString.page * 1 || 1,
			limit = this.queryString.limit * 1 || 10,
			skip = (page - 1) * limit;
		this.query = this.query.skip(skip).limit(limit);

		return this;
	}
}

let numberWithCommas = x => {
	return x.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
};

const ErrorResponse = (res, status, msg, param, array, object) => {
	res.status(status ? status : 400).json(
		object
			? object
			: {
					code: 300,
					error: array ? [...array] : [{ msg, param }],
			  }
	);
};

const getUniquePasscode = (length, alpha) => {
	var p = "1234567890";
	if (alpha)
		p = "1234567890abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
	return [...Array(length ? Number(length) : 4)].reduce(
		a => a + p[~~(Math.random() * p.length)],
		""
	);
};

let pagination = (total, pageNum, limitNum, result) => {
	let page = pageNum * 1 || 1,
		limit = limitNum * 1 || 10,
		skip = (page - 1) * limit;
	end = page * limit;

	return {
		nextPage: end < total ? page + 1 : null,
		prevPage: skip > 0 ? page - 1 : null,
		limit,
		page,
		next: end < total ? true : false,
		prev: skip > 0 ? true : false,
		total,
		result,
	};
};

module.exports = {
	APIfeatures,
	ErrorResponse,
	getUniquePasscode,
	numberWithCommas,
	pagination,
};
