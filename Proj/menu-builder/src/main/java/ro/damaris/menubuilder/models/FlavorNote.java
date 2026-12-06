package ro.damaris.menubuilder.models;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.Entity;
import jakarta.persistence.Transient;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import ro.damaris.menubuilder.strategies.FormatStrategy;
import ro.damaris.menubuilder.strategies.QuoteFormatStrategy;
import ro.damaris.menubuilder.strategies.UppercaseFormatStrategy;
import ro.damaris.menubuilder.visitors.MenuVisitor;

@Entity
@Getter
@Setter
@NoArgsConstructor
public class FlavorNote extends BaseElement {

    private String text;
    private String formatType = "NONE";

    @Transient
    @JsonIgnore
    private FormatStrategy formatStrategy;

    public FlavorNote(String text) {
        this.text = text;
        this.formatType = "NONE";
    }

    public FlavorNote(String text, FormatStrategy formatStrategy) {
        this.text = text;
        this.formatStrategy = formatStrategy;
        this.formatType = detectFormatType(formatStrategy);
    }

    public FlavorNote(String text, String formatType) {
        this.text = text;
        this.formatType = normalizeFormatType(formatType);
        this.formatStrategy = resolveStrategy(this.formatType);
    }

    public String getFormattedText() {
        if (formatStrategy == null) {
            formatStrategy = resolveStrategy(formatType);
        }
        if (formatStrategy != null) {
            return formatStrategy.format(text);
        }
        return text;
    }

    private static String normalizeFormatType(String type) {
        if (type == null || type.isBlank()) {
            return "NONE";
        }
        return type.trim().toUpperCase();
    }

    private static String detectFormatType(FormatStrategy strategy) {
        if (strategy instanceof UppercaseFormatStrategy) {
            return "UPPERCASE";
        }
        if (strategy instanceof QuoteFormatStrategy) {
            return "QUOTE";
        }
        return "NONE";
    }

    private static FormatStrategy resolveStrategy(String type) {
        if (type == null) {
            return null;
        }
        return switch (type.trim().toUpperCase()) {
            case "UPPERCASE" -> new UppercaseFormatStrategy();
            case "QUOTE" -> new QuoteFormatStrategy();
            default -> null;
        };
    }

    @Override
    public void print(String indent) {
        System.out.println(indent + "FlavorNote: " + getFormattedText());
    }

    @Override
    public void accept(MenuVisitor visitor) {
        visitor.visit(this);
    }
}
