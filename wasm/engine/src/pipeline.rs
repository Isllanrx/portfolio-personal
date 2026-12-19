use crate::csv::{detect_delimiter, parse_number, skip_bom, Reader};
use crate::global::Global;

const MAX_COLUMNS: usize = 24;
const MAX_POINTS: usize = 60_000;
const MAX_INPUT: usize = 64 * 1024 * 1024;
const NUMERIC_SHARE: f64 = 0.9;
const NONE: u32 = u32::MAX;

const SUMMARY_FIELDS: usize = 12;
const COLUMN_FIELDS: usize = 4;
const STAT_FIELDS: usize = 6;

const STATUS_OK: u32 = 0;
const STATUS_EMPTY: u32 = 1;
const STATUS_NO_NUMERIC: u32 = 2;
const STATUS_NO_INPUT: u32 = 3;

const KIND_EMPTY: u8 = 0;
const KIND_NUMBER: u8 = 1;
const KIND_TEXT: u8 = 2;

struct Pipeline {
    delimiter: u8,
    decimal_comma: bool,
    header_fields: usize,
    columns: usize,
    numeric: [bool; MAX_COLUMNS],
    summary: [u32; SUMMARY_FIELDS],
    column_info: [u32; MAX_COLUMNS * COLUMN_FIELDS],
    stats: [f64; MAX_COLUMNS * STAT_FIELDS],
    samples: [u32; MAX_POINTS],
    sample_count: usize,
    points: [f32; MAX_POINTS * 3],
}

static INPUT: Global<Vec<u8>> = Global::new(Vec::new());

static PIPELINE: Global<Pipeline> = Global::new(Pipeline {
    delimiter: 0,
    decimal_comma: false,
    header_fields: 0,
    columns: 0,
    numeric: [false; MAX_COLUMNS],
    summary: [0; SUMMARY_FIELDS],
    column_info: [0; MAX_COLUMNS * COLUMN_FIELDS],
    stats: [0.0; MAX_COLUMNS * STAT_FIELDS],
    samples: [0; MAX_POINTS],
    sample_count: 0,
    points: [0.0; MAX_POINTS * 3],
});

fn pipeline() -> &'static mut Pipeline {
    PIPELINE.get()
}

fn input() -> &'static mut Vec<u8> {
    INPUT.get()
}

struct Row {
    kinds: [u8; MAX_COLUMNS],
    fields: usize,
    blank: bool,
}

fn read_row(reader: &mut Reader, data: &[u8], decimal_comma: bool, columns: usize) -> Row {
    let mut row = Row { kinds: [KIND_EMPTY; MAX_COLUMNS], fields: 0, blank: false };
    let mut first_empty = false;
    loop {
        let field = reader.next_field();
        let bytes = &data[field.start..field.end];
        if row.fields == 0 {
            first_empty = bytes.is_empty();
        }
        if row.fields < columns && !bytes.is_empty() {
            row.kinds[row.fields] = if parse_number(bytes, decimal_comma).is_some() { KIND_NUMBER } else { KIND_TEXT };
        }
        row.fields += 1;
        if field.last {
            break;
        }
    }
    row.blank = row.fields == 1 && first_empty;
    row
}

fn read_values(
    reader: &mut Reader,
    data: &[u8],
    p: &Pipeline,
    values: &mut [f64; MAX_COLUMNS],
    missing: &mut [bool; MAX_COLUMNS],
) -> (usize, bool) {
    let mut fields = 0;
    let mut complete = true;
    *missing = [false; MAX_COLUMNS];
    loop {
        let field = reader.next_field();
        if fields < p.columns && p.numeric[fields] {
            match parse_number(&data[field.start..field.end], p.decimal_comma) {
                Some(value) => values[fields] = value,
                None => {
                    complete = false;
                    missing[fields] = true;
                }
            }
        }
        fields += 1;
        if field.last {
            break;
        }
    }
    (fields, complete)
}

#[unsafe(no_mangle)]
pub extern "C" fn pipe_reserve(len: u32) -> *mut u8 {
    let len = len as usize;
    if len == 0 || len > MAX_INPUT {
        return core::ptr::null_mut();
    }
    let buffer = input();
    buffer.clear();
    buffer.resize(len, 0);
    buffer.as_mut_ptr()
}

#[unsafe(no_mangle)]
pub extern "C" fn pipe_run(len: u32) -> u32 {
    let p = pipeline();
    p.summary = [0; SUMMARY_FIELDS];
    p.column_info = [0; MAX_COLUMNS * COLUMN_FIELDS];
    p.stats = [0.0; MAX_COLUMNS * STAT_FIELDS];
    p.numeric = [false; MAX_COLUMNS];
    p.sample_count = 0;
    p.columns = 0;

    let buffer = input();
    if buffer.is_empty() {
        return STATUS_NO_INPUT;
    }
    buffer.truncate(len as usize);
    analyze(p, buffer)
}

fn analyze(p: &mut Pipeline, data: &[u8]) -> u32 {
    let start = skip_bom(data);
    if start >= data.len() {
        return STATUS_EMPTY;
    }

    p.delimiter = detect_delimiter(data, start);
    p.decimal_comma = p.delimiter == b';';

    let mut reader = Reader::new(data, start, p.delimiter);
    let mut header_fields = 0;
    loop {
        let field = reader.next_field();
        if header_fields < MAX_COLUMNS {
            let info = header_fields * COLUMN_FIELDS;
            p.column_info[info] = field.start as u32;
            p.column_info[info + 1] = field.end as u32;
        }
        header_fields += 1;
        if field.last {
            break;
        }
    }
    let body_start = reader.position();
    p.header_fields = header_fields;
    p.columns = header_fields.min(MAX_COLUMNS);

    let mut number_hits = [0u32; MAX_COLUMNS];
    let mut text_hits = [0u32; MAX_COLUMNS];
    let mut rows_total = 0u32;
    let mut rows_blank = 0u32;
    let mut rows_malformed = 0u32;
    let mut rows_well_formed = 0u32;

    while !reader.done() {
        let row = read_row(&mut reader, data, p.decimal_comma, p.columns);
        rows_total += 1;
        if row.blank {
            rows_blank += 1;
            continue;
        }
        if row.fields != header_fields {
            rows_malformed += 1;
            continue;
        }
        rows_well_formed += 1;
        for column in 0..p.columns {
            match row.kinds[column] {
                KIND_NUMBER => number_hits[column] += 1,
                KIND_TEXT => text_hits[column] += 1,
                _ => {}
            }
        }
    }

    let mut numeric_columns = 0u32;
    for column in 0..p.columns {
        let filled = (number_hits[column] + text_hits[column]) as f64;
        let is_numeric = number_hits[column] > 0 && number_hits[column] as f64 >= filled * NUMERIC_SHARE;
        p.numeric[column] = is_numeric;
        let info = column * COLUMN_FIELDS;
        p.column_info[info + 2] = is_numeric as u32;
        p.column_info[info + 3] = number_hits[column];
        if is_numeric {
            numeric_columns += 1;
            let stat = column * STAT_FIELDS;
            p.stats[stat + 2] = f64::INFINITY;
            p.stats[stat + 3] = f64::NEG_INFINITY;
        }
    }

    let stride = (rows_well_formed as usize).div_ceil(MAX_POINTS).max(1);
    let mut rows_silver = 0u32;
    let mut rows_dropped = 0u32;

    if numeric_columns > 0 {
        let mut values = [0.0f64; MAX_COLUMNS];
        let mut missing = [false; MAX_COLUMNS];
        let mut second = Reader::new(data, body_start, p.delimiter);
        while !second.done() {
            let row_start = second.position();
            let (fields, complete) = read_values(&mut second, data, p, &mut values, &mut missing);
            if fields != header_fields {
                continue;
            }
            if !complete {
                rows_dropped += 1;
                for (column, &is_missing) in missing.iter().enumerate().take(p.columns) {
                    if is_missing {
                        p.stats[column * STAT_FIELDS + 1] += 1.0;
                    }
                }
                continue;
            }
            if (rows_silver as usize).is_multiple_of(stride) && p.sample_count < MAX_POINTS {
                p.samples[p.sample_count] = row_start as u32;
                p.sample_count += 1;
            }
            rows_silver += 1;
            for (column, &value) in values.iter().enumerate().take(p.columns) {
                if !p.numeric[column] {
                    continue;
                }
                let stat = column * STAT_FIELDS;
                let count = p.stats[stat] + 1.0;
                let delta = value - p.stats[stat + 4];
                let mean = p.stats[stat + 4] + delta / count;
                p.stats[stat] = count;
                p.stats[stat + 4] = mean;
                p.stats[stat + 5] += delta * (value - mean);
                if value < p.stats[stat + 2] {
                    p.stats[stat + 2] = value;
                }
                if value > p.stats[stat + 3] {
                    p.stats[stat + 3] = value;
                }
            }
        }
        for column in 0..p.columns {
            if !p.numeric[column] {
                continue;
            }
            let stat = column * STAT_FIELDS;
            let count = p.stats[stat];
            p.stats[stat + 5] = if count > 1.0 { (p.stats[stat + 5] / (count - 1.0)).sqrt() } else { 0.0 };
            if count == 0.0 {
                p.stats[stat + 2] = 0.0;
                p.stats[stat + 3] = 0.0;
            }
        }
    }

    p.summary = [
        rows_total,
        rows_blank,
        rows_malformed,
        rows_well_formed,
        rows_silver,
        rows_dropped,
        header_fields as u32,
        p.columns as u32,
        numeric_columns,
        p.delimiter as u32,
        p.sample_count as u32,
        p.decimal_comma as u32,
    ];

    if numeric_columns == 0 {
        STATUS_NO_NUMERIC
    } else {
        STATUS_OK
    }
}

fn normalize(p: &Pipeline, column: u32, value: f64) -> f32 {
    if column == NONE {
        return 0.0;
    }
    let stat = column as usize * STAT_FIELDS;
    let min = p.stats[stat + 2];
    let range = p.stats[stat + 3] - min;
    if range <= 0.0 {
        0.0
    } else {
        (((value - min) / range) * 2.0 - 1.0) as f32
    }
}

fn valid_axis(p: &Pipeline, column: u32) -> bool {
    column == NONE || ((column as usize) < p.columns && p.numeric[column as usize])
}

#[unsafe(no_mangle)]
pub extern "C" fn pipe_project(x_column: u32, y_column: u32, z_column: u32) -> u32 {
    let p = pipeline();
    let data = input();
    if data.is_empty() || !valid_axis(p, x_column) || !valid_axis(p, y_column) || !valid_axis(p, z_column) {
        return 0;
    }
    let mut values = [0.0f64; MAX_COLUMNS];
    let mut missing = [false; MAX_COLUMNS];
    for index in 0..p.sample_count {
        let mut reader = Reader::new(data, p.samples[index] as usize, p.delimiter);
        read_values(&mut reader, data, p, &mut values, &mut missing);
        let x = normalize(p, x_column, pick(&values, x_column));
        let y = normalize(p, y_column, pick(&values, y_column));
        let z = normalize(p, z_column, pick(&values, z_column));
        let base = index * 3;
        p.points[base] = x;
        p.points[base + 1] = y;
        p.points[base + 2] = z;
    }
    p.sample_count as u32
}

fn pick(values: &[f64; MAX_COLUMNS], column: u32) -> f64 {
    if column == NONE {
        0.0
    } else {
        values[column as usize]
    }
}

#[unsafe(no_mangle)]
pub extern "C" fn pipe_input() -> *const u8 {
    input().as_ptr()
}

#[unsafe(no_mangle)]
pub extern "C" fn pipe_summary() -> *const u32 {
    pipeline().summary.as_ptr()
}

#[unsafe(no_mangle)]
pub extern "C" fn pipe_columns() -> *const u32 {
    pipeline().column_info.as_ptr()
}

#[unsafe(no_mangle)]
pub extern "C" fn pipe_stats() -> *const f64 {
    pipeline().stats.as_ptr()
}

#[unsafe(no_mangle)]
pub extern "C" fn pipe_points() -> *const f32 {
    pipeline().points.as_ptr()
}

#[unsafe(no_mangle)]
pub extern "C" fn pipe_max_columns() -> u32 {
    MAX_COLUMNS as u32
}
