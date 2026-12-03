package com.diamond.web;

import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.ErrorResponse;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.server.ResponseStatusException;

/** Todos los errores salen como {"message": "..."} para que el frontend los muestre tal cual. */
@RestControllerAdvice
public class ApiExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(ApiExceptionHandler.class);

    private static ResponseEntity<Map<String, String>> res(HttpStatus s, String msg) {
        return ResponseEntity.status(s).body(Map.of("message", msg));
    }

    @ExceptionHandler(ResponseStatusException.class)
    ResponseEntity<Map<String, String>> status(ResponseStatusException e) {
        return res(HttpStatus.valueOf(e.getStatusCode().value()), e.getReason() == null ? "Error" : e.getReason());
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    ResponseEntity<Map<String, String>> validacion(MethodArgumentNotValidException e) {
        var f = e.getBindingResult().getFieldError();
        return res(HttpStatus.BAD_REQUEST, f == null ? "Datos inválidos" : f.getField() + ": " + f.getDefaultMessage());
    }

    @ExceptionHandler(DuplicateKeyException.class)
    ResponseEntity<Map<String, String>> duplicado(DuplicateKeyException e) {
        return res(HttpStatus.CONFLICT, "Ya existe un registro con esos datos (por ejemplo, el correo)");
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    ResponseEntity<Map<String, String>> integridad(DataIntegrityViolationException e) {
        return res(HttpStatus.BAD_REQUEST, "Los datos no cumplen las restricciones de la base de datos");
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    ResponseEntity<Map<String, String>> jsonInvalido(HttpMessageNotReadableException e) {
        return res(HttpStatus.BAD_REQUEST, "El cuerpo de la petición no es un JSON válido");
    }

    @ExceptionHandler(Exception.class)
    ResponseEntity<Map<String, String>> otro(Exception e) {
        if (e instanceof ErrorResponse er) {   // 404, 405, 415... propios de Spring MVC
            return res(HttpStatus.valueOf(er.getStatusCode().value()), er.getBody().getDetail() == null ? "Error" : er.getBody().getDetail());
        }
        log.error("Error no controlado", e);
        return res(HttpStatus.INTERNAL_SERVER_ERROR, "Error interno del servidor");
    }
}
