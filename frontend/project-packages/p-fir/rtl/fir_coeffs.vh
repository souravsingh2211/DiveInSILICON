// Made by model/fir_model.py. Q1.15 coefficients of the low-pass filter.
function signed [15:0] coeff(input integer k);
    case (k)
        0: coeff = -16'sd114;
        1: coeff = -16'sd159;
        2: coeff = -16'sd139;
        3: coeff = 16'sd291;
        4: coeff = 16'sd1450;
        5: coeff = 16'sd3284;
        6: coeff = 16'sd5246;
        7: coeff = 16'sd6524;
        8: coeff = 16'sd6524;
        9: coeff = 16'sd5246;
        10: coeff = 16'sd3284;
        11: coeff = 16'sd1450;
        12: coeff = 16'sd291;
        13: coeff = -16'sd139;
        14: coeff = -16'sd159;
        default: coeff = -16'sd114;
    endcase
endfunction
