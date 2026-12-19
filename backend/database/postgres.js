// Compatibility layer: the login/register controller was written with
// PostgreSQL-style calls (db.query with $1, $2 and result.rows).
// This adapter runs those same calls on the project's SQLite database,
// so the whole backend uses ONE database and works out of the box.

const db = require("./database");

function query(sql, params = []) {
    // Convert $1, $2 ... to ? and order the parameters accordingly
    const ordered = [];
    const text = sql.replace(/\$(\d+)/g, (match, n) => {
        ordered.push(params[Number(n) - 1]);
        return "?";
    });

    return new Promise((resolve, reject) => {
        db.all(text, ordered, (err, rows) => {
            if (err) return reject(err);
            resolve({ rows: rows || [] });
        });
    });
}

module.exports = { query };
